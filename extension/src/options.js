import { createClient } from './api.js';
import { DEFAULTS, TOKEN_PATTERN, loadSettings, originPattern, saveSettings, trimSlash } from './settings.js';

const form = document.getElementById('form');
const message = document.getElementById('message');

function show(kind, text) {
  message.className = `notice ${kind}`;
  message.textContent = text;
  message.hidden = false;
}

function setAccountLink(appUrl) {
  document.getElementById('account-link').href = `${trimSlash(appUrl || DEFAULTS.appUrl)}/account`;
}

async function init() {
  const settings = await loadSettings();
  form.token.value = settings.token;
  form.apiUrl.value = settings.apiUrl;
  form.appUrl.value = settings.appUrl;
  setAccountLink(settings.appUrl);
}

form.appUrl.addEventListener('input', () => setAccountLink(form.appUrl.value));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const token = form.token.value.trim();
  const apiUrl = trimSlash(form.apiUrl.value) || DEFAULTS.apiUrl;
  const appUrl = trimSlash(form.appUrl.value) || DEFAULTS.appUrl;

  if (!TOKEN_PATTERN.test(token)) {
    show('error', 'That isn’t an access token. It starts with bigfoot_ and is 51 characters long.');
    form.token.focus();
    return;
  }
  for (const url of [apiUrl, appUrl]) {
    if (!/^https?:\/\/[^/\s]+/i.test(url)) {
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
  form.token.value = '';
  show('', 'Token forgotten. Revoke it on the Account page too if you won’t use it again.');
});

init();
