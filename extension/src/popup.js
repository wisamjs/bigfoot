/**
 * The popup: reads the job on the tab into a form, says when it is already in Bigfoot, and adds or
 * updates it. What it sends is application.js's; this file only draws the form and keeps its state.
 */
import { createClient } from './api.js';
import { FIELD_LENGTH, applicationUpdate, cleanJob, findExisting, missingFields, newApplication, today } from './application.js';
import { findPostings } from './boards.js';
import { el, externalLink, showNotice } from './dom.js';
import { extractJob } from './extract.js';
import { fromLinkedInTab, isLinkedIn } from './linkedin.js';
import { isHttpUrl } from './posting-url.js';
import { loadSettings } from './settings.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const fields = form.elements;
const submit = $('submit');
const showMessage = (notice) => showNotice($('message'), notice);
for (const input of [fields.company, fields.title]) input.maxLength = FIELD_LENGTH;

/**
 * Already applied? Yes adds it In progress, applied today; No adds it Shortlisted. When the job is
 * already in Bigfoot, Yes splits in two: a new application, or updating the one there. The last Yes
 * or No is remembered.
 */
const CHOICES = {
  new: { option: 'Yes', withExisting: 'Yes (new application)', button: 'Add to applications' },
  update: { option: 'Yes (update existing application)', button: 'Update application' },
  shortlist: { option: 'No', button: 'Add to shortlist' },
};

const state = {
  /** The job as read from the tab, cleaned (application.js). */
  job: null,
  /** 'new', 'update', or 'shortlist'. */
  choice: 'new',
  /** The application already in Bigfoot for this job, when there is one. */
  existing: null,
  /**
   * The company's own posting for a LinkedIn job (boards.js), when one is found or picked: saved as
   * the job posting in place of LinkedIn's link, which stops working when the post closes.
   */
  companyPosting: null,
  /** Counts posting lookups, so a later one wins over an earlier one still running. */
  lookups: 0,
};

function openSettings() {
  chrome.runtime.openOptionsPage();
  window.close();
}
$('open-settings').addEventListener('click', openSettings);
$('setup-settings').addEventListener('click', openSettings);

/** The job on the active tab, as extract.js or linkedin.js reads it. */
async function readTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const blank = { company: '', title: '', posting_url: '', source: 'none' };
  if (!tab || !isHttpUrl(tab.url)) return blank;
  // Never script a LinkedIn page (linkedin.js says why): its address and title are enough.
  if (isLinkedIn(tab.url)) return fromLinkedInTab(tab.url, tab.title);
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractJob });
    return result || { ...blank, posting_url: tab.url };
  } catch {
    // Pages the extension can't script, such as the Chrome Web Store: keep the address at least.
    return { ...blank, posting_url: tab.url };
  }
}

function fillForm() {
  fields.company.value = state.job.company;
  fields.title.value = state.job.title;
  $('hint').textContent = state.job.hint || '';
  $('hint').hidden = !state.job.hint;
}

/** What the job seeker typed, trimmed. */
function answer() {
  return {
    company: fields.company.value.trim(),
    title: fields.title.value.trim(),
    postingUrl: state.companyPosting?.url ?? state.job.posting_url,
    on: today(),
  };
}

// The company's own posting.

function showPosting(...children) {
  $('posting').replaceChildren(...children);
  $('posting').hidden = !children.length;
}

const postingHint = (text) => el('p', { className: 'hint', textContent: text });

function renderFound(posting) {
  state.companyPosting = posting;
  const notThis = el('button', { type: 'button', className: 'link-button', textContent: 'Not this one' });
  notThis.addEventListener('click', () => {
    state.companyPosting = null;
    showPosting(postingHint('Keeping the LinkedIn link.'));
  });
  const where = posting.location ? ` · ${posting.location}` : '';
  const found = el('span', { textContent: `✓ Found on ${posting.ats}${where}` });
  showPosting(el('p', { className: 'posting-found' }, found, ' ', externalLink(posting.url, 'View'), ' · ', notThis));
}

function renderPostingChoices(choices) {
  state.companyPosting = null;
  const option = (label, posting, checked = false) => {
    const input = el('input', { type: 'radio', name: 'company-posting', checked });
    input.addEventListener('change', () => (state.companyPosting = posting));
    const view = posting ? [' ', externalLink(posting.url, 'View')] : [];
    return el('label', { className: 'choice' }, input, el('span', { textContent: label }), ...view);
  };
  const sameTitle = choices.every((c) => c.title === choices[0].title);
  const label = (posting) => {
    const where = posting.location || posting.ats;
    return sameTitle ? where : `${posting.title}${where ? ` · ${where}` : ''}`;
  };
  showPosting(
    el(
      'fieldset',
      { className: 'choices' },
      el('legend', { textContent: 'Which posting is it?' }),
      ...choices.map((posting) => option(label(posting), posting)),
      option('None of these: keep the LinkedIn link', null, true),
    ),
  );
}

/** Looks for a LinkedIn job on the company's own board, then calls `onFound` with the links it found. */
async function lookUpPosting(onFound = () => {}) {
  const lookup = ++state.lookups;
  state.companyPosting = null;
  const { company, title } = answer();
  if (state.job.source !== 'linkedin' || !company || !title) return showPosting();
  showPosting(postingHint('Looking for the company’s own posting…'));
  const { found, choices } = await findPostings(company, title);
  if (lookup !== state.lookups) return;
  if (found) renderFound(found);
  else if (choices.length) renderPostingChoices(choices);
  else showPosting();
  onFound([found, ...choices].filter(Boolean).map((p) => p.url));
}

// Already applied?

function choiceKeys() {
  return state.existing ? ['new', 'update', 'shortlist'] : ['new', 'shortlist'];
}

function renderChoices() {
  const group = $('applied');
  group.classList.toggle('stacked', Boolean(state.existing));
  group.replaceChildren(
    ...choiceKeys().map((key) => {
      const { option, withExisting } = CHOICES[key];
      const button = el('button', { type: 'button', textContent: (state.existing && withExisting) || option });
      button.setAttribute('role', 'radio');
      button.dataset.value = key;
      return button;
    }),
  );
  setChoice(state.choice);
}

function setChoice(value) {
  state.choice = choiceKeys().includes(value) ? value : 'new';
  for (const button of $('applied').querySelectorAll('button')) {
    const on = button.dataset.value === state.choice;
    button.setAttribute('aria-checked', String(on));
    button.tabIndex = on ? 0 : -1;
  }
  submit.textContent = CHOICES[state.choice].button;
}

function pick(value) {
  setChoice(value);
  if (state.choice !== 'update') chrome.storage.local.set({ applied: state.choice === 'new' }).catch(() => {});
}

$('applied').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) pick(button.dataset.value);
});
// A radio group moves with the arrow keys.
$('applied').addEventListener('keydown', (event) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const keys = choiceKeys();
  pick(keys[(keys.indexOf(state.choice) + step + keys.length) % keys.length]);
  $('applied').querySelector(`[data-value="${state.choice}"]`).focus();
});

// Saving.

/** Adds or updates the application; resolves the saved one and the notice's title. */
async function save(client) {
  const typed = answer();
  if (state.choice === 'update') {
    const { existing } = state;
    const saved = await client.updateApplication(existing.id, applicationUpdate(existing, typed));
    return { saved, title: existing.status === 'shortlisted' ? 'Marked applied and updated' : 'Application updated' };
  }
  const shortlist = state.choice === 'shortlist';
  const saved = await client.createApplication(newApplication({ ...typed, shortlist }));
  return { saved, title: shortlist ? 'Added to your shortlist' : 'Added to your applications' };
}

async function main() {
  const settings = await loadSettings();
  if (!settings.token) {
    $('setup').hidden = false;
    return;
  }
  const client = createClient(settings);
  const applicationUrl = (id) => `${settings.appUrl}/applications/${id}`;

  state.job = cleanJob(await readTab());
  const { applied: remembered } = await chrome.storage.local.get('applied').catch(() => ({}));
  state.choice = remembered === false ? 'shortlist' : 'new';
  renderChoices();
  fillForm();
  form.hidden = false;
  // The first field to fill in, or Add when the page filled both.
  ([fields.company, fields.title].find((input) => !input.value) ?? submit).focus();

  // Look for this posting among the job seeker's applications while they check the form: by the
  // page's link, the company and title, or a company posting found for it.
  const applications = client.listApplications().catch((error) => {
    if (error.status === 401) showMessage({ kind: 'error', title: 'Can’t connect to Bigfoot', text: error.message });
    return [];
  });
  const checkExisting = async (postingUrls = []) => {
    if (state.existing) return;
    const list = await applications;
    const match = [state.job.posting_url, ...postingUrls]
      .map((posting_url) => findExisting(list, { ...state.job, posting_url }))
      .find(Boolean);
    if (!match || state.existing) return;
    state.existing = match;
    // Already there: updating it is the likeliest answer, and saves a duplicate.
    state.choice = 'update';
    renderChoices();
    const where = match.status === 'shortlisted' ? 'on your shortlist' : `applied ${match.applied_on}`;
    showMessage({
      title: 'Already in Bigfoot',
      text: `${match.company} · ${match.title}, ${where}.`,
      link: { href: applicationUrl(match.id), text: 'Open it' },
    });
  };
  checkExisting();
  lookUpPosting(checkExisting);
  // On LinkedIn's search pane the title is typed in, so look again once it is.
  for (const input of [fields.company, fields.title]) input.addEventListener('change', () => lookUpPosting(checkExisting));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const missing = missingFields(answer());
    if (missing.length) {
      fields[missing[0]].focus();
      showMessage({ kind: 'error', title: `Add the ${missing.join(' and ')}.` });
      return;
    }
    const updating = state.choice === 'update';
    submit.disabled = true;
    submit.textContent = updating ? 'Updating…' : 'Adding…';
    try {
      const { saved, title } = await save(client);
      form.hidden = true;
      showMessage({ kind: 'success', title, text: `${saved.company} · ${saved.title}` });
      $('open-application').href = applicationUrl(saved.id);
      $('done').hidden = false;
      $('open-application').focus();
    } catch (error) {
      const title = updating ? 'Couldn’t update the application' : 'Couldn’t add the application';
      showMessage({ kind: 'error', title, text: error.message });
      submit.textContent = CHOICES[state.choice].button;
    } finally {
      submit.disabled = false;
    }
  });

  $('add-another').addEventListener('click', () => {
    $('message').hidden = true;
    $('done').hidden = true;
    fillForm();
    lookUpPosting();
    setChoice(state.choice);
    form.hidden = false;
    fields.company.focus();
  });
}

main().catch((error) => showMessage({ kind: 'error', title: 'Something went wrong', text: String(error?.message) }));
