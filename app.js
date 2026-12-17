const STORAGE_KEY_DATA = 'dgm_vocab_data_v1';
const STORAGE_KEY_URL = 'dgm_csv_url_v1';
const STORAGE_KEY_THEME = 'dgm_theme_v1';

// Sample Data (Google Sheets Link မထည့်ရသေးခင် စမ်းသပ်ရန်)
const SAMPLE_DATA = [
  {
    no: '1',
    mainCategory: 'Greetings & Social Interaction',
    subCategory: 'Basic Greetings & Polite Expressions',
    wordType: 'Phrase / Expression',
    article: '-',
    german: 'Hallo',
    english: 'Hello',
    myanmar: 'မင်္ဂလာပါ',
    notes: 'နှုတ်ဆက်စကား',
    section: '1',
    unit: '1'
  },
  {
    no: '18',
    mainCategory: 'Food, Dining & Health',
    subCategory: 'Drinks & Beverages',
    wordType: 'Noun',
    article: 'der',
    german: 'Kaffee',
    english: 'Coffee',
    myanmar: 'ကော်ဖီ',
    notes: 'ကျားလိင် (Masculine)',
    section: '1',
    unit: '1'
  },
  {
    no: '22',
    mainCategory: 'Food, Dining & Health',
    subCategory: 'Food & Ingredients',
    wordType: 'Noun',
    article: 'der',
    german: 'Käse',
    english: 'Cheese',
    myanmar: 'ချိစ်',
    notes: 'Kaese ဟုလည်း ရေးနိုင်သည် (ကျားလိင်)',
    section: '4',
    unit: '1'
  },
  {
    no: '23',
    mainCategory: 'Food, Dining & Health',
    subCategory: 'Drinks & Beverages',
    wordType: 'Noun',
    article: 'die',
    german: 'Milch',
    english: 'Milk',
    myanmar: 'နွားနို့',
    notes: 'မိန်းမလိင် (Feminine)',
    section: '1',
    unit: '1'
  },
  {
    no: '27',
    mainCategory: 'Food, Dining & Health',
    subCategory: 'Drinks & Beverages',
    wordType: 'Noun',
    article: 'das',
    german: 'Wasser',
    english: 'Water',
    myanmar: 'ရေ',
    notes: 'နပုံးလိင် (Neuter)',
    section: '1',
    unit: '1'
  }
];

let vocabulary = [];
let showAll = false;
let activeArticle = '';
let selectedMainCat = '';
let selectedSubCat = '';
let searchQuery = '';

// DOM Elements
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const toggleAllBtn = document.getElementById('toggleAllBtn');
const articlePills = document.querySelectorAll('.article-pill');
const mainCatSelect = document.getElementById('mainCatSelect');
const subCatSelect = document.getElementById('subCatSelect');
const entryCount = document.getElementById('entryCount');
const syncStatus = document.getElementById('syncStatus');
const welcomeState = document.getElementById('welcomeState');
const dictionaryList = document.getElementById('dictionaryList');
const randomBtn = document.getElementById('randomBtn');
const themeBtn = document.getElementById('themeBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const closeModalBackdrop = document.getElementById('closeModalBackdrop');
const csvUrlInput = document.getElementById('csvUrlInput');
const saveSyncBtn = document.getElementById('saveSyncBtn');
const resetSampleBtn = document.getElementById('resetSampleBtn');
const modalFeedback = document.getElementById('modalFeedback');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadCachedData();
  setupEventListeners();

  const savedUrl = localStorage.getItem(STORAGE_KEY_URL);
  if (savedUrl) {
    csvUrlInput.value = savedUrl;
    fetchSheetData(savedUrl, true);
  }
});

function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-mode');
    themeBtn.textContent = '☀️';
  }
}

function toggleTheme() {
  const isDark = document.body.classList.toggle('dark-mode');
  themeBtn.textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
}

function normalizeGerman(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .trim();
}

function resetAllFilters() {
  showAll = false;
  activeArticle = '';
  selectedMainCat = '';
  selectedSubCat = '';
  searchQuery = '';

  searchInput.value = '';
  clearSearchBtn.classList.add('hidden');
  toggleAllBtn.classList.remove('active');
  toggleAllBtn.textContent = '📖 Show All';
  articlePills.forEach(p => p.classList.remove('active'));
  mainCatSelect.value = '';
  subCatSelect.value = '';
}

function loadCachedData() {
  const cached = localStorage.getItem(STORAGE_KEY_DATA);
  if (cached) {
    try {
      vocabulary = JSON.parse(cached);
      syncStatus.textContent = `Cached (${vocabulary.length} words)`;
    } catch (e) {
      vocabulary = [...SAMPLE_DATA];
    }
  } else {
    vocabulary = [...SAMPLE_DATA];
    syncStatus.textContent = 'Sample Mode';
  }
  populateCategories();
  renderEntries();
}

// Robust CSV Parser (Handles commas inside quotes)
function parseCSV(csvText) {
  const rows = [];
  let currentRow = [];
  let currentVal = '';
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !insideQuotes) {
      if (char === '\r') i++;
      currentRow.push(currentVal.trim());
      if (currentRow.some(cell => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }

  if (currentVal !== '' || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some(cell => cell !== '')) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) return [];

  // Map rows based on Excel/Google Sheets Schema (Columns A to K)
  return rows.slice(1).map((cols, idx) => ({
    no: cols[0] || String(idx + 1),
    mainCategory: cols[1] || '',
    subCategory: cols[2] || '',
    wordType: cols[3] || '',
    article: cols[4] || '-',
    german: cols[5] || '',
    english: cols[6] || '',
    myanmar: cols[7] || '',
    notes: cols[8] || '',
    section: cols[9] || '-',
    unit: cols[10] || '-'
  })).filter(item => item.german !== '');
}

// Fetch from Google Sheets Published CSV
async function fetchSheetData(url, isBackground = false) {
  if (!url) return;
  syncStatus.textContent = 'Syncing...';
  if (!isBackground) {
    modalFeedback.style.color = 'var(--text-secondary)';
    modalFeedback.textContent = 'Google Sheets မှ ဒေတာဆွဲယူနေပါသည်...';
  }

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Network error');
    const csvText = await response.text();
    const parsed = parseCSV(csvText);

    if (parsed.length === 0) {
      throw new Error('စာလုံးဒေတာ မတွေ့ရှိပါ');
    }

    vocabulary = parsed;
    localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(vocabulary));
    localStorage.setItem(STORAGE_KEY_URL, url);

    syncStatus.textContent = `Synced (${vocabulary.length} words)`;
    if (!isBackground) {
      modalFeedback.style.color = 'var(--color-das)';
      modalFeedback.textContent = `အောင်မြင်ပါသည်! စာလုံးပေါင်း ${vocabulary.length} လုံး သိမ်းဆည်းပြီးပါပြီ။`;
    }

    populateCategories();
    renderEntries();
  } catch (error) {
    syncStatus.textContent = 'Offline (Cached)';
    if (!isBackground) {
      modalFeedback.style.color = 'var(--color-die)';
      modalFeedback.textContent = 'ချိတ်ဆက်မှု မအောင်မြင်ပါ။ Published CSV Link မှန်ကန်မှု ရှိ/မရှိ ပြန်စစ်ပေးပါ။';
    }
  }
}

// Populate Main & Sub Category Dropdowns while preserving valid state
function populateCategories() {
  const mainCats = [...new Set(vocabulary.map(v => v.mainCategory).filter(Boolean))].sort();
  mainCatSelect.innerHTML = '<option value="">All Main Categories (အုပ်စုကြီးအားလုံး)</option>';
  mainCats.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    mainCatSelect.appendChild(opt);
  });

  if (selectedMainCat && mainCats.includes(selectedMainCat)) {
    mainCatSelect.value = selectedMainCat;
  } else {
    selectedMainCat = '';
    mainCatSelect.value = '';
  }

  updateSubCategories();
}

function updateSubCategories() {
  const filtered = selectedMainCat
    ? vocabulary.filter(v => v.mainCategory === selectedMainCat)
    : vocabulary;
  const subCats = [...new Set(filtered.map(v => v.subCategory).filter(Boolean))].sort();

  subCatSelect.innerHTML = '<option value="">All Sub-Categories (ခေါင်းစဉ်ငယ်အားလုံး)</option>';
  subCats.forEach(sub => {
    const opt = document.createElement('option');
    opt.value = sub;
    opt.textContent = sub;
    subCatSelect.appendChild(opt);
  });

  if (selectedSubCat && subCats.includes(selectedSubCat)) {
    subCatSelect.value = selectedSubCat;
  } else {
    selectedSubCat = '';
    subCatSelect.value = '';
  }
}

function getArticleClass(article) {
  if (!article) return 'other';
  const a = article.toLowerCase();
  if (a === 'der') return 'der';
  if (a.startsWith('die')) return 'die';
  if (a === 'das') return 'das';
  return 'other';
}

// Native German Audio (de-DE) with Voice Guard
function speakGerman(text) {
  if (!('speechSynthesis' in window)) {
    alert('သင့် Browser တွင် အသံထွက်စနစ် မပါဝင်ပါ။');
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'de-DE';
  utterance.rate = 0.92;

  const voices = window.speechSynthesis.getVoices();
  const germanVoice =
    voices.find(v => v.lang === 'de-DE') ||
    voices.find(v => v.lang.startsWith('de'));

  if (germanVoice) {
    utterance.voice = germanVoice;
  }

  window.speechSynthesis.speak(utterance);
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

// XSS ကာကွယ်ရန် HTML စာသားများကို စစ်ထုတ်ပေးသော Function
function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function isValidGoogleSheetCSV(url) {
  const domain = 'docs.google.com/spreadsheets/';
  return url.startsWith('https://' + domain) && url.includes('output=csv');
}

// Render Filtered Dictionary Entries
function renderEntries(customList = null) {
  const isFilterActive =
    showAll ||
    activeArticle !== '' ||
    selectedMainCat !== '' ||
    selectedSubCat !== '' ||
    searchQuery !== '';

  if (!isFilterActive && !customList) {
    welcomeState.classList.remove('hidden');
    dictionaryList.innerHTML = '';
    entryCount.textContent = `${vocabulary.length} total entries`;
    return;
  }

  welcomeState.classList.add('hidden');

  const results = customList || vocabulary.filter(item => {
    if (activeArticle) {
      if (activeArticle === 'die') {
        if (!item.article.toLowerCase().startsWith('die')) return false;
      } else if (activeArticle === '-') {
        if (['der', 'die', 'die (plural)', 'das'].includes(item.article.toLowerCase())) return false;
      } else {
        if (item.article.toLowerCase() !== activeArticle) return false;
      }
    }

    if (selectedMainCat && item.mainCategory !== selectedMainCat) return false;
    if (selectedSubCat && item.subCategory !== selectedSubCat) return false;

    if (searchQuery) {
      const normQuery = normalizeGerman(searchQuery);
      const rawQuery = searchQuery.toLowerCase();

      const matchGerman =
        normalizeGerman(item.german).includes(normQuery) ||
        item.german.toLowerCase().includes(rawQuery);
      const matchEnglish = item.english.toLowerCase().includes(rawQuery);
      const matchMyanmar = item.myanmar.includes(searchQuery);

      if (!matchGerman && !matchEnglish && !matchMyanmar) return false;
    }

    return true;
  });

  entryCount.textContent = `Showing ${results.length} of ${vocabulary.length} entries`;

  if (results.length === 0) {
    dictionaryList.innerHTML = `
      <div class="welcome-card">
        <p>ရှာဖွေထားသော စကားလုံး မတွေ့ရှိပါ။</p>
      </div>
    `;
    return;
  }

  dictionaryList.innerHTML = results.map(item => {
    const artClass = getArticleClass(item.article);
    const hasArticle = item.article && item.article !== '-';
    const speakText = hasArticle && !item.article.includes('Plural')
      ? `${item.article} ${item.german}`
      : item.german;

    return `
      <article class="entry-card ${artClass}">
        <div class="entry-top">
          <div class="headword-group">
            ${hasArticle ? `<span class="article-tag ${artClass}">${escapeHTML(item.article)}</span>` : ''}
            <span class="german-word">${escapeHTML(item.german)}</span>
            <span class="word-type">${escapeHTML(item.wordType)}</span>
          </div>
          <button class="audio-btn" type="button" data-speak="${escapeHTML(speakText)}" title="အသံထွက် နားထောင်ရန်">
            🔊
          </button>
        </div>

        <div class="meanings">
          <div class="en-meaning">${escapeHTML(item.english)}</div>
          <div class="mm-meaning">${escapeHTML(item.myanmar)}</div>
        </div>

        ${item.notes && item.notes !== '-' ? `<div class="entry-notes">📝 ${escapeHTML(item.notes)}</div>` : ''}

        <div class="entry-meta">
          <span>📂 ${escapeHTML(item.mainCategory)}${item.subCategory ? ' › ' + escapeHTML(item.subCategory) : ''}</span>
          <span>Duolingo: Sec ${escapeHTML(item.section)} &bull; Unit ${escapeHTML(item.unit)}</span>
        </div>
      </article>
    `;
  }).join('');
}

// Event Listeners
function setupEventListeners() {
  // Event delegation for Audio buttons (Safe against single quotes / special characters)
  dictionaryList.addEventListener('click', e => {
    const btn = e.target.closest('.audio-btn');
    if (btn && btn.dataset.speak) {
      speakGerman(btn.dataset.speak);
    }
  });

  searchInput.addEventListener('input', e => {
    searchQuery = e.target.value.trim();
    clearSearchBtn.classList.toggle('hidden', searchQuery === '');
    renderEntries();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    renderEntries();
  });

  toggleAllBtn.addEventListener('click', () => {
    showAll = !showAll;
    toggleAllBtn.classList.toggle('active', showAll);
    toggleAllBtn.textContent = showAll ? '📕 Hide All' : '📖 Show All';
    renderEntries();
  });

  articlePills.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetArt = btn.dataset.article;
      if (activeArticle === targetArt) {
        activeArticle = '';
        btn.classList.remove('active');
      } else {
        articlePills.forEach(p => p.classList.remove('active'));
        activeArticle = targetArt;
        btn.classList.add('active');
      }
      renderEntries();
    });
  });

  mainCatSelect.addEventListener('change', e => {
    selectedMainCat = e.target.value;
    selectedSubCat = '';
    updateSubCategories();
    renderEntries();
  });

  subCatSelect.addEventListener('change', e => {
    selectedSubCat = e.target.value;
    renderEntries();
  });

  randomBtn.addEventListener('click', () => {
    if (vocabulary.length === 0) return;
    const randomItem = vocabulary[Math.floor(Math.random() * vocabulary.length)];
    renderEntries([randomItem]);
    entryCount.textContent = '🎲 Random Entry';
  });

  themeBtn.addEventListener('click', toggleTheme);

  settingsBtn.addEventListener('click', () => {
    modalFeedback.textContent = '';
    settingsModal.classList.remove('hidden');
  });

  const closeModal = () => settingsModal.classList.add('hidden');
  closeSettingsBtn.addEventListener('click', closeModal);
  closeModalBackdrop.addEventListener('click', closeModal);

  saveSyncBtn.addEventListener('click', () => {
    const url = csvUrlInput.value.trim();
    if (!url) {
      modalFeedback.style.color = 'var(--color-die)';
      modalFeedback.textContent = 'CSV URL ထည့်သွင်းပေးပါ။';
      return;
    }
    if (!isValidGoogleSheetCSV(url)) {
      modalFeedback.style.color = 'var(--color-die)';
      modalFeedback.textContent = 'Google Sheets မှ Published CSV Link အစစ်ကိုသာ ထည့်သွင်းပါ။';
      return;
    }
    fetchSheetData(url, false);
  });

  resetSampleBtn.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_DATA);
    csvUrlInput.value = '';
    resetAllFilters();
    loadCachedData();
    modalFeedback.style.color = 'var(--color-das)';
    modalFeedback.textContent = 'Sample Data ပြန်လည်ထည့်သွင်းပြီးပါပြီ။';
  });
}
