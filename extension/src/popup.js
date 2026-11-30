import { createClient, findExisting } from './api.js';
import { findPostings } from './boards.js';
import { extractJob } from './extract.js';
import { fromLinkedInTab, isLinkedIn } from './linkedin.js';
import { loadSettings } from './settings.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const message = $('message');

function showMessage(kind, title, body = '', link = null) {
  message.className = `notice ${kind}`;
  message.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = title;
  message.append(strong);
  if (body) message.append(body);
  if (link) {
    message.append(' ');
    const a = document.createElement('a');
    a.href = link.href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = link.text;
    message.append(a);
  }
  message.hidden = false;
}

function hideMessage() {
  message.hidden = true;
}

/** Today in the job seeker's time zone, as YYYY-MM-DD. */
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function openSettings() {
  chrome.runtime.openOptionsPage();
  window.close();
}
$('open-settings').addEventListener('click', openSettings);
$('setup-settings').addEventListener('click', openSettings);

async function readTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const blank = { company: '', title: '', posting_url: '', source: 'none' };
  if (!tab || !/^https?:/.test(tab.url || '')) return blank;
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

function fillForm(job) {
  form.company.value = job.company;
  form.title.value = job.title;
  $('hint').textContent = job.hint || '';
  $('hint').hidden = !job.hint;
}

/**
 * The company's own posting for a LinkedIn job (boards.js), when one is found or picked. It is
 * saved as the job posting in place of LinkedIn's link, which stops working when the post closes.
 */
let companyPosting = null;
let lookups = 0;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function showPosting(...children) {
  const box = $('posting');
  box.replaceChildren(...children);
  box.hidden = !children.length;
}

function viewLink(posting) {
  return el('a', { href: posting.url, target: '_blank', rel: 'noopener', textContent: 'View' });
}

function renderFound(posting) {
  companyPosting = posting;
  const notThis = el('button', { type: 'button', className: 'link-button', textContent: 'Not this one' });
  notThis.addEventListener('click', () => {
    companyPosting = null;
    showPosting(el('p', { className: 'hint', textContent: 'Keeping the LinkedIn link.' }));
  });
  showPosting(
    el(
      'p',
      { className: 'posting-found' },
      el('span', { textContent: `✓ Found on ${posting.ats}${posting.location ? ` · ${posting.location}` : ''}` }),
      ' ',
      viewLink(posting),
      ' · ',
      notThis,
    ),
  );
}

function renderPostingChoices(choices) {
  companyPosting = null;
  const fieldset = el('fieldset', { className: 'choices' }, el('legend', { textContent: 'Which posting is it?' }));
  const option = (label, posting, checked = false) => {
    const input = el('input', { type: 'radio', name: 'company-posting', checked });
    input.addEventListener('change', () => (companyPosting = posting));
    const text = el('span', { textContent: label });
    return el('label', { className: 'choice' }, input, text, ...(posting ? [' ', viewLink(posting)] : []));
  };
  const sameTitle = choices.every((c) => c.title === choices[0].title);
  for (const posting of choices) {
    const where = posting.location || posting.ats;
    fieldset.append(option(sameTitle ? where : `${posting.title}${where ? ` · ${where}` : ''}`, posting));
  }
  fieldset.append(option('None of these: keep the LinkedIn link', null, true));
  showPosting(fieldset);
}

/** Looks for a LinkedIn job on the company's own board. A later lookup wins over an earlier one still running. */
async function lookUpPosting(job, onDone = () => {}) {
  const lookup = ++lookups;
  companyPosting = null;
  const company = form.company.value.trim();
  const title = form.title.value.trim();
  if (job.source !== 'linkedin' || !company || !title) return showPosting();
  showPosting(el('p', { className: 'hint', textContent: 'Looking for the company’s own posting…' }));
  const { found, choices } = await findPostings(company, title);
  if (lookup !== lookups) return;
  if (found) renderFound(found);
  else if (choices.length) renderPostingChoices(choices);
  else showPosting();
  onDone([found, ...choices].filter(Boolean).map((p) => p.url));
}

/**
 * Already applied? Yes adds it In progress, applied today; No adds it Shortlisted, with no applied
 * date (Bigfoot's GLOSSARY.md, status). When the job is already in Bigfoot, Yes splits in two: a new
 * application, or updating the one there with this posting. The last Yes or No is remembered.
 */
const CHOICES = {
  new: { option: 'Yes', withExisting: 'Yes (new application)', button: 'Add to applications' },
  update: { option: 'Yes (update existing application)', button: 'Update application' },
  shortlist: { option: 'No', withExisting: 'No', button: 'Add to shortlist' },
};
let choice = 'new';
/** The application already in Bigfoot for this job, when there is one. */
let existing = null;

function choices() {
  return existing ? ['new', 'update', 'shortlist'] : ['new', 'shortlist'];
}

function renderChoices() {
  const group = $('applied');
  group.classList.toggle('stacked', Boolean(existing));
  group.replaceChildren(
    ...choices().map((key) => {
      const label = existing ? CHOICES[key].withExisting || CHOICES[key].option : CHOICES[key].option;
      const button = el('button', { type: 'button', textContent: label });
      button.setAttribute('role', 'radio');
      button.dataset.value = key;
      return button;
    }),
  );
  setChoice(choice);
}

function setChoice(value) {
  choice = choices().includes(value) ? value : 'new';
  for (const b of $('applied').querySelectorAll('button')) {
    const on = b.dataset.value === choice;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  $('submit').textContent = CHOICES[choice].button;
}

function pick(value) {
  setChoice(value);
  if (choice !== 'update') chrome.storage.local.set({ applied: choice === 'new' }).catch(() => {});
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
  const list = choices();
  pick(list[(list.indexOf(choice) + step + list.length) % list.length]);
  $('applied').querySelector(`[data-value="${choice}"]`).focus();
});

/** The job posting this application gets: the company's own when found or picked, or the page's. */
function postingUrl(job) {
  const url = companyPosting ? companyPosting.url : job.posting_url;
  return /^https?:\/\/\S+$/i.test(url || '') ? url.slice(0, 2048) : '';
}

/** A new application. The job posting goes with it unseen: it is how the next visit knows it is already in Bigfoot. */
function body(job) {
  const value = (name) => form[name].value.trim();
  const application = { company: value('company'), title: value('title') };
  if (choice === 'shortlist') application.status = 'shortlisted';
  else application.applied_on = today();
  if (postingUrl(job)) application.posting_url = postingUrl(job);
  return application;
}

/**
 * The changes that update the existing application with this posting: its company, title, and job
 * posting are overwritten. A Shortlisted one is also marked applied today, since the answer was
 * Yes; an applied one keeps its status, so a Done one isn't reopened.
 */
function changes(job) {
  const update = body(job);
  delete update.applied_on;
  if (existing.status === 'shortlisted') Object.assign(update, { status: 'in_progress', applied_on: today() });
  return update;
}

function validate(application) {
  const missing = ['company', 'title'].filter((name) => !application[name]);
  if (missing.length) {
    form[missing[0]].focus();
    return `Add the ${missing.join(' and ')}.`;
  }
  return '';
}

async function main() {
  const settings = await loadSettings();
  if (!settings.token) {
    $('setup').hidden = false;
    return;
  }
  const client = createClient(settings);
  const applicationUrl = (id) => `${settings.appUrl}/applications/${id}`;

  const job = await readTab();
  const { applied: remembered } = await chrome.storage.local.get('applied').catch(() => ({}));
  choice = remembered === false ? 'shortlist' : 'new';
  renderChoices();
  fillForm(job);
  form.hidden = false;
  (job.company ? form.title : form.company).focus();
  if (job.company && job.title) form.querySelector('#submit').focus();

  // Look for this posting among the job seeker's applications while they check the form: by the
  // page's link, the company and title, or a company posting found for it.
  const applications = client.listApplications().catch((error) => {
    if (error.status === 401) showMessage('error', 'Can’t connect to Bigfoot', error.message);
    return [];
  });
  const checkExisting = async (postingUrls = []) => {
    if (existing) return;
    const list = await applications;
    const match = [job.posting_url, ...postingUrls]
      .map((posting_url) => findExisting(list, { ...job, posting_url }))
      .find(Boolean);
    if (!match || existing) return;
    existing = match;
    // Already there: updating it is the likeliest answer, and saves a duplicate.
    choice = 'update';
    renderChoices();
    const where = existing.status === 'shortlisted' ? 'on your shortlist' : `applied ${existing.applied_on}`;
    showMessage('', 'Already in Bigfoot', `${existing.company} · ${existing.title}, ${where}.`, {
      href: applicationUrl(existing.id),
      text: 'Open it',
    });
  };
  checkExisting();
  lookUpPosting(job, checkExisting);
  // On LinkedIn's search pane the title is typed in, so look again once it is.
  for (const field of [form.company, form.title]) field.addEventListener('change', () => lookUpPosting(job, checkExisting));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const application = body(job);
    const problem = validate(application);
    if (problem) {
      showMessage('error', problem);
      return;
    }
    const submit = $('submit');
    const updating = choice === 'update';
    submit.disabled = true;
    submit.textContent = updating ? 'Updating…' : 'Adding…';
    try {
      const saved = updating
        ? await client.updateApplication(existing.id, changes(job))
        : await client.createApplication(application);
      form.hidden = true;
      let title = saved.status === 'shortlisted' ? 'Added to your shortlist' : 'Added to your applications';
      if (updating) title = existing.status === 'shortlisted' ? 'Marked applied and updated' : 'Application updated';
      showMessage('success', title, `${saved.company} · ${saved.title}`);
      $('open-application').href = applicationUrl(saved.id);
      $('done').hidden = false;
      $('open-application').focus();
    } catch (error) {
      showMessage('error', updating ? 'Couldn’t update the application' : 'Couldn’t add the application', error.message);
      submit.textContent = CHOICES[choice].button;
    } finally {
      submit.disabled = false;
    }
  });

  $('add-another').addEventListener('click', () => {
    hideMessage();
    $('done').hidden = true;
    fillForm(job);
    lookUpPosting(job);
    setChoice(choice);
    form.hidden = false;
    form.company.focus();
  });
}

main().catch((error) => showMessage('error', 'Something went wrong', String(error && error.message)));
