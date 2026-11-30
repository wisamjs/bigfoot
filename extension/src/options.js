import { createClient } from './api.js';
import { showNotice } from './dom.js';
import { isHttpUrl } from './posting-url.js';
import { DEFAULTS, TOKEN_PATTERN, loadSettings, originPattern, saveSettings, trimSlash } from './settings.js';

const form = document.getElementById('form');
const fields = form.elements;
const message = document.getElementById('message');

const show = (kind, text) => showNotice(message, { kind, text });

function setAccountLink(appUrl) {
  document.getElementById('account-link').href = `${trimSlash(appUrl || DEFAULTS.appUrl)}/account`;
}

async function init() {
  const settings = await loadSettings();
  fields.token.value = settings.token;
  fields.apiUrl.value = settings.apiUrl;
  fields.appUrl.value = settings.appUrl;
  setAccountLink(settings.appUrl);
}

fields.appUrl.addEventListener('input', () => setAccountLink(fields.appUrl.value));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const token = fields.token.value.trim();
  const apiUrl = trimSlash(fields.apiUrl.value) || DEFAULTS.apiUrl;
  const appUrl = trimSlash(fields.appUrl.value) || DEFAULTS.appUrl;

  if (!TOKEN_PATTERN.test(token)) {
    show('error', 'That isn’t an access token. It starts with bigfoot_ and is 51 characters long.');
    fields.token.focus();
    return;
  }
  for (const url of [apiUrl, appUrl]) {
    if (!isHttpUrl(url)) {
      show('error', `${url} isn’t an http(s) address.`);
      return;
    }
  }

  // The default API is in the manifest; any other needs the job seeker's permission. This has to run
  // in the click's user gesture, before any other await.
  if (apiUrl !== DEFAULTS.apiUrl) {
    const granted = await chrome.permissions.request({ origins: [originPattern(apiUrl)] });
    if (!granted) {
      show('error', `The extension needs permission to reach ${apiUrl}.`);
      return;
    }
  }

  show('', 'Testing the token…');
  try {
    const applications = await createClient({ apiUrl, token }).listApplications();
    await saveSettings({ token, apiUrl, appUrl });
    show('success', `Connected. You have ${applications.length} application${applications.length === 1 ? '' : 's'} in Bigfoot.`);
  } catch (error) {
    show('error', error.message);
  }
});

document.getElementById('forget').addEventListener('click', async () => {
  await chrome.storage.local.remove('token');
  fields.token.value = '';
  show('', 'Token forgotten. Revoke it on the Account page too if you won’t use it again.');
});

init();
