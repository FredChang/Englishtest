// AI 英文導師對話模組 (Gemini API 驅動)
// 支援 ChatGPT 風格介面、對話難度調整、NPC 探索交談遊戲模式 (隨機 3~5 項情報)、Gemini 原音高精度語音辨識、按需語法糾錯按鈕與對話記憶持久化

import { APP_VERSION } from './version.js?v=2.9.0';

const STORAGE_KEY_API_KEY = 'englishtest_gemini_api_key';
const STORAGE_KEY_MODEL = 'englishtest_gemini_model';
const STORAGE_KEY_TOPIC = 'englishtest_gemini_topic';
const STORAGE_KEY_DIFFICULTY = 'englishtest_gemini_difficulty';
const STORAGE_KEY_VOICE_AUTO = 'englishtest_gemini_voice_auto';
const STORAGE_KEY_CHAT_SESSION = 'englishtest_aichat_session_v1';

const DEFAULT_API_KEY = '';
const DEFAULT_MODEL = 'gemini-3.8-flash';

export const CHAT_TOPICS = [
  { id: 'npc_mystery', name: '🕵️ NPC 情緒與生活閒聊 (自然解鎖情報)', desc: '在輕鬆日常交談中認識 NPC，聊聊生活，解開身上隨機的 3～5 個未知祕密！', prompt: 'an interactive mystery NPC' },
  { id: 'free', name: '☕ 自由閒聊 (Free Talk)', desc: '輕鬆像朋友一樣聊聊日常生活、愛好與想法', prompt: 'a friendly, encouraging English-speaking friend chatting casually about daily life, hobbies, and ideas' },
  { id: 'cafe', name: '🍰 咖啡廳/餐廳點餐 (Cafe & Restaurant)', desc: '模擬在國外咖啡廳或餐廳向店員點餐詢問', prompt: 'a polite, helpful barista/waiter at an American cafe taking customer orders and offering suggestions' },
  { id: 'interview', name: '💼 英文求職面試 (Job Interview)', desc: '外商或英文職位面試練習，訓練精確回答', prompt: 'a professional hiring manager at an international tech company conducting a job interview with thoughtful follow-up questions' },
  { id: 'airport', name: '✈️ 機場與海關入境 (Airport & Travel)', desc: '模擬機場報到、問路及海關問答', prompt: 'an immigration officer and airline ground staff at an international airport checking passports and answering traveler questions' },
  { id: 'hotel', name: '🏨 飯店入住與旅遊諮詢 (Hotel & Concierge)', desc: '練習入住登記、房間問題反饋與行程建議', prompt: 'a warm and courteous hotel front desk receptionist helping guests check in and giving local travel recommendations' }
];

export const DIFFICULTY_LEVELS = {
  beginner: {
    name: '初級入門',
    speechRate: 0.85,
    prompt: `Level: BEGINNER (A1-A2).
- Use VERY SHORT, SIMPLE sentences (max 10-15 words per sentence).
- Limit vocabulary to common daily words (CEFR A1/A2). Avoid complex idioms, advanced slang, or long subordinate clauses.
- Keep responses friendly, warm, and brief (only 1 to 2 short sentences total).
- Ask only ONE simple follow-up question that naturally continues the current topic (NEVER repeat generic opener questions like "How was your day?" or "What is your name?" if already asked).`
  },
  intermediate: {
    name: '中級實用',
    speechRate: 0.95,
    prompt: `Level: INTERMEDIATE (B1-B2).
- Speak naturally like a native speaker in everyday life.
- Sentences can be normal length with standard conversational phrases.
- Keep response around 2 to 3 sentences, followed by one engaging follow-up question that builds on what the user just said.`
  },
  advanced: {
    name: '高級進階',
    speechRate: 1.0,
    prompt: `Level: ADVANCED (C1-C2).
- Use rich, precise vocabulary, natural idioms, and authentic phrasal verbs.
- Challenge the user with in-depth questions and natural nuance.`
  }
};

// 豐富的 NPC 秘密情報資料庫 (隨機抽取 3～5 個項目)
export const NPC_CANDIDATES = [
  {
    name: 'Chloe (克蘿伊)',
    gender: 'female',
    avatar: '👩‍🎨',
    items: [
      { key: 'job', label: '💼 職業 (Job)', answer: 'Illustrator (插畫家)', clue: 'draws pictures and children book covers on a tablet' },
      { key: 'hobby', label: '🎨 興趣 (Hobby)', answer: 'Baking bread (烘焙麵包)', clue: 'loves the smell of fresh yeast and ovens on Sunday mornings' },
      { key: 'pet', label: '🐱 寵物 (Pet)', answer: 'A fat orange cat (橘貓)', clue: 'has a chubby furry pet who loves knocking water cups over' },
      { key: 'drink', label: '☕ 最愛飲品 (Drink)', answer: 'Matcha latte (抹茶拿鐵)', clue: 'green Japanese tea with steamed milk and little sugar' },
      { key: 'city', label: '🏙️ 嚮往城市 (Dream City)', answer: 'Kyoto (京都)', clue: 'an ancient Japanese city with temples and autumn leaves' }
    ]
  },
  {
    name: 'Marcus (馬克思)',
    gender: 'male',
    avatar: '👨‍🍳',
    items: [
      { key: 'job', label: '💼 職業 (Job)', answer: 'Head Chef (主廚)', clue: 'spends all day in a hot kitchen cooking Italian pasta and steak' },
      { key: 'hobby', label: '🎸 興趣 (Hobby)', answer: 'Playing bass guitar (彈貝斯)', clue: 'plays thick 4-string musical instruments in an indie rock band' },
      { key: 'pet', label: '🐶 寵物 (Pet)', answer: 'Border Collie (邊境牧羊犬)', clue: 'a very smart dog who catches frisbees at the park' },
      { key: 'sport', label: '⚽ 最愛運動 (Sport)', answer: 'Rock climbing (攀岩)', clue: 'loves climbing artificial walls or outdoor boulders on weekends' }
    ]
  },
  {
    name: 'Sophie (蘇菲)',
    gender: 'female',
    avatar: '👩‍🔬',
    items: [
      { key: 'job', label: '💼 職業 (Job)', answer: 'Marine Biologist (海洋生物學家)', clue: 'studies dolphins, coral reefs, and ocean ecosystems' },
      { key: 'hobby', label: '📷 興趣 (Hobby)', answer: 'Scuba diving (水肺潛水)', clue: 'breathes through oxygen tanks exploring deep underwater caves' },
      { key: 'snack', label: '🍫 最愛零食 (Snack)', answer: 'Dark chocolate (黑巧克力)', clue: 'bitter-sweet cocoa bars above 85% purity' },
      { key: 'dream', label: '🏝️ 夢想 (Dream)', answer: 'Protect the coral reefs (守護珊瑚礁)', clue: 'wants to save colorful underwater ecosystems from bleaching' },
      { key: 'music', label: '🎵 音樂 (Music)', answer: 'Jazz music (爵士樂)', clue: 'smooth saxophone and piano melodies' }
    ]
  },
  {
    name: 'Leo (里歐)',
    gender: 'male',
    avatar: '👨‍💻',
    items: [
      { key: 'job', label: '💼 職業 (Job)', answer: 'Game Developer (遊戲工程師)', clue: 'writes C# code and designs 3D levels for indie video games' },
      { key: 'hobby', label: '🎮 興趣 (Hobby)', answer: 'Speedrunning RPGs (快通角色扮演遊戲)', clue: 'beats video games as fast as possible against the world clock' },
      { key: 'food', label: '🍕 最愛食物 (Food)', answer: 'Pepperoni pizza (義式臘腸披薩)', clue: 'cheesy flatbread topped with spicy round sausage slices' },
      { key: 'pet', label: '🦜 寵物 (Pet)', answer: 'Green Parrot (綠鸚鵡)', clue: 'a colorful feathered bird that repeats words and laughs' }
    ]
  },
  {
    name: 'Hannah (漢娜)',
    gender: 'female',
    avatar: '👩‍✈️',
    items: [
      { key: 'job', label: '💼 職業 (Job)', answer: 'Airline Pilot (民航機飛行員)', clue: 'flies commercial Boeing and Airbus planes at 35,000 feet' },
      { key: 'hobby', label: '🏃‍♀️ 興趣 (Hobby)', answer: 'Running marathons (跑馬拉松)', clue: 'runs 42 kilometers in big international city races' },
      { key: 'drink', label: '☕ 最愛飲品 (Drink)', answer: 'Double espresso (雙份義式濃縮)', clue: 'two strong bitter shots of coffee with thick golden crema' },
      { key: 'country', label: '🗺️ 最愛國家 (Favorite Country)', answer: 'Iceland (冰島)', clue: 'a cold Nordic island with glaciers, volcanoes, and northern lights' }
    ]
  }
];

function voiceNameHasWord(name, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i').test(name);
}

export function classifyVoiceGender(voice) {
  const text = `${voice?.name || ''} ${voice?.voiceURI || ''}`.toLowerCase();
  if (!text.trim()) return 'unknown';

  // 女聲特徵字眼
  if (
    /female|woman|girl|女/i.test(text) ||
    /samantha|zira|hazel|jenny|amy|emma|aria|karen|victoria|susan|linda|catherine|joanna|stephanie|fiona|moira|tessa|ava|allison/i.test(text)
  ) {
    if (!voiceNameHasWord(text, 'male') || voiceNameHasWord(text, 'female')) {
      return 'female';
    }
  }

  // 男聲特徵字眼
  if (
    /male|man|boy|男/i.test(text) ||
    /daniel|brian|david|mark|james|guy|alex|fred|tom|john|george|robert|oliver|arthur|richard/i.test(text)
  ) {
    if (!voiceNameHasWord(text, 'female')) {
      return 'male';
    }
  }

  return 'unknown';
}

export function pickVoiceForGender(gender) {
  const want = gender === 'male' ? 'male' : 'female';
  const voices = window.speechSynthesis?.getVoices?.() || [];
  if (!voices.length) return null;

  // 優先篩選英文語音
  const english = voices.filter((v) => {
    const lang = (v.lang || '').toLowerCase().replace(/_/g, '-');
    const name = (v.name || '').toLowerCase();
    return lang.startsWith('en') || name.includes('english') || name.includes('英文');
  });
  const pool = english.length ? english : voices;

  // 1. 精準匹配性別
  const matched = pool.filter((v) => classifyVoiceGender(v) === want);
  if (matched.length) return matched[0];

  // 2. 備用匹配方案
  if (want === 'male') {
    const labelMale = pool.filter((v) => {
      const n = (v.name || '').toLowerCase();
      return voiceNameHasWord(n, 'male') && !voiceNameHasWord(n, 'female');
    });
    if (labelMale.length) return labelMale[0];

    const notFemale = pool.filter((v) => classifyVoiceGender(v) !== 'female');
    if (notFemale.length > 1) return notFemale[1];
    if (notFemale.length) return notFemale[0];
  } else {
    const labelFemale = pool.filter((v) => voiceNameHasWord((v.name || '').toLowerCase(), 'female'));
    if (labelFemale.length) return labelFemale[0];

    const notMale = pool.filter((v) => classifyVoiceGender(v) !== 'male');
    if (notMale.length) return notMale[0];
  }

  return pool[0];
}

export class AiChatPractice {
  constructor(options = {}) {
    this.container = options.container || document.getElementById('screen-aichat');
    this.onBack = options.onBack || (() => {});

    this.apiKey = localStorage.getItem(STORAGE_KEY_API_KEY) || DEFAULT_API_KEY;
    this.modelName = DEFAULT_MODEL; // 鎖定 gemini-3.8-flash
    this.currentTopic = localStorage.getItem(STORAGE_KEY_TOPIC) || 'npc_mystery';
    this.difficulty = localStorage.getItem(STORAGE_KEY_DIFFICULTY) || 'beginner';
    this.autoSpeak = localStorage.getItem(STORAGE_KEY_VOICE_AUTO) !== 'false';

    this.currentNpc = null;
    this.npcSlots = []; // [{ key, label, answer, clue, unlocked: bool }]

    this.messages = [];
    this.isGenerating = false;

    // 語音錄製與辨識狀態 (優先使用 Gemini 原音高精度辨識，並保留瀏覽器 SpeechRecognition 作為備援)
    this.recognition = null;
    this.isRecording = false;
    this.isAudioRecording = false;
    this.silenceTimer = null;
    this.mediaRecorder = null;
    this.mediaStream = null;
    this.audioChunks = [];
    this.audioCtx = null;
    this.vadInterval = null;
    this.recordingCancelled = false;
    this.recordingStartTime = 0;
    this.preferWebSpeechFallback = false;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        try { window.speechSynthesis.getVoices(); } catch (e) {}
      };
    }

    this.initElements();
    this.bindEvents();
    this.initSpeechRecognition();
  }

  initElements() {
    this.els = {
      backBtn: document.getElementById('aichat-back-btn'),
      settingsBtn: document.getElementById('aichat-settings-btn'),
      clearBtn: document.getElementById('aichat-clear-btn'),
      difficultySelect: document.getElementById('aichat-difficulty-select'),
      topicSelect: document.getElementById('aichat-topic-select'),
      messageList: document.getElementById('aichat-messages'),
      input: document.getElementById('aichat-input'),
      sendBtn: document.getElementById('aichat-send-btn'),
      micBtn: document.getElementById('aichat-mic-btn'),
      micCancelBtn: document.getElementById('aichat-mic-cancel-btn'),
      autoVoiceToggle: document.getElementById('aichat-autovoice-toggle'),
      
      // NPC 情節專屬 UI
      npcDossier: document.getElementById('aichat-npc-dossier'),
      npcAvatar: document.getElementById('aichat-npc-avatar'),
      npcName: document.getElementById('aichat-npc-name'),
      npcHint: document.getElementById('aichat-npc-hint'),
      npcSlotsContainer: document.getElementById('aichat-npc-slots'),
      npcNextBtn: document.getElementById('aichat-npc-next-btn'),

      // Settings modal
      settingsModal: document.getElementById('aichat-modal'),
      modalCloseBtn: document.getElementById('aichat-modal-close'),
      modalApiKeyInput: document.getElementById('aichat-modal-key-input'),
      modalModelSelect: document.getElementById('aichat-modal-model-select'),
      modalSaveBtn: document.getElementById('aichat-modal-save-btn'),
      modalResetKeyBtn: document.getElementById('aichat-modal-resetkey-btn')
    };

    if (this.els.difficultySelect) {
      this.els.difficultySelect.value = this.difficulty;
    }

    if (this.els.topicSelect) {
      this.els.topicSelect.innerHTML = CHAT_TOPICS.map(t => 
        `<option value="${t.id}" ${t.id === this.currentTopic ? 'selected' : ''}>${t.name}</option>`
      ).join('');
    }

    if (this.els.autoVoiceToggle) {
      this.els.autoVoiceToggle.checked = this.autoSpeak;
    }
  }

  bindEvents() {
    this.els.backBtn?.addEventListener('click', () => {
      this.cancelAnyRecording();
      this.onBack();
    });
    this.els.settingsBtn?.addEventListener('click', () => this.openSettingsModal());
    this.els.modalCloseBtn?.addEventListener('click', () => this.closeSettingsModal());
    this.els.modalSaveBtn?.addEventListener('click', () => this.saveSettingsFromModal());
    this.els.modalResetKeyBtn?.addEventListener('click', () => {
      if (this.els.modalApiKeyInput) {
        this.els.modalApiKeyInput.value = '';
      }
    });

    this.els.clearBtn?.addEventListener('click', () => {
      if (confirm('確定要清空當前對話紀錄嗎？')) {
        this.cancelAnyRecording();
        this.clearChatSession();
        this.messages = [];
        this.renderMessages();
        this.sendGreeting();
      }
    });

    this.els.difficultySelect?.addEventListener('change', (e) => {
      this.cancelAnyRecording();
      this.difficulty = e.target.value;
      localStorage.setItem(STORAGE_KEY_DIFFICULTY, this.difficulty);
      this.clearChatSession();
      this.messages = [];
      this.renderMessages();
      this.sendGreeting();
    });

    this.els.topicSelect?.addEventListener('change', (e) => {
      this.cancelAnyRecording();
      this.currentTopic = e.target.value;
      localStorage.setItem(STORAGE_KEY_TOPIC, this.currentTopic);
      this.clearChatSession();
      this.messages = [];
      this.renderMessages();
      this.sendGreeting();
    });

    this.els.npcNextBtn?.addEventListener('click', () => {
      this.cancelAnyRecording();
      this.clearChatSession();
      this.pickRandomNpc();
      this.messages = [];
      this.renderMessages();
      this.sendGreeting();
    });

    this.els.autoVoiceToggle?.addEventListener('change', (e) => {
      this.autoSpeak = e.target.checked;
      localStorage.setItem(STORAGE_KEY_VOICE_AUTO, this.autoSpeak ? 'true' : 'false');
    });

    this.els.sendBtn?.addEventListener('click', () => this.handleSendMessage());
    this.els.input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.handleSendMessage();
      }
    });

    this.els.micBtn?.addEventListener('click', () => this.toggleSpeechRecognition());
    this.els.micCancelBtn?.addEventListener('click', () => this.cancelAnyRecording());
  }

  saveChatSession() {
    try {
      const cleanMessages = this.messages
        .filter(m => !m.isLoading && !m.isTranscribing && !m.isError)
        .slice(-50)
        .map(m => ({
          ...m,
          isCheckingGrammar: false
        }));
      const payload = {
        topic: this.currentTopic,
        difficulty: this.difficulty,
        currentNpc: this.currentNpc,
        npcSlots: this.npcSlots,
        messages: cleanMessages,
        updatedAt: Date.now()
      };
      localStorage.setItem(STORAGE_KEY_CHAT_SESSION, JSON.stringify(payload));
    } catch (e) {
      console.warn('Failed to save chat session:', e);
    }
  }

  loadChatSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CHAT_SESSION);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || data.topic !== this.currentTopic || data.difficulty !== this.difficulty) {
        return false;
      }
      if (!Array.isArray(data.messages) || data.messages.length === 0) {
        return false;
      }
      if (this.currentTopic === 'npc_mystery') {
        if (!data.currentNpc || !Array.isArray(data.npcSlots)) return false;
        this.currentNpc = data.currentNpc;
        this.npcSlots = data.npcSlots;
      }
      this.messages = data.messages;
      return true;
    } catch (e) {
      return false;
    }
  }

  clearChatSession() {
    try {
      localStorage.removeItem(STORAGE_KEY_CHAT_SESSION);
    } catch (e) {}
  }

  getVoiceGender() {
    if (this.currentTopic === 'npc_mystery' && this.currentNpc?.gender) {
      return this.currentNpc.gender;
    }
    return 'female';
  }

  pickRandomNpc() {
    const candidate = NPC_CANDIDATES[Math.floor(Math.random() * NPC_CANDIDATES.length)];
    this.currentNpc = candidate;

    // 隨機抽取 3～5 個項目
    const shuffledItems = [...candidate.items].sort(() => Math.random() - 0.5);
    const count = Math.min(shuffledItems.length, Math.max(3, Math.floor(Math.random() * 3) + 3)); // 3, 4 或 5 個
    this.npcSlots = shuffledItems.slice(0, count).map(it => ({
      key: it.key,
      label: it.label,
      answer: it.answer,
      clue: it.clue,
      unlocked: false
    }));

    this.renderNpcDossier();
  }

  renderNpcDossier() {
    if (!this.els.npcDossier) return;

    if (this.currentTopic !== 'npc_mystery') {
      this.els.npcDossier.classList.add('hidden');
      return;
    }

    this.els.npcDossier.classList.remove('hidden');
    if (this.els.npcAvatar) this.els.npcAvatar.textContent = this.currentNpc?.avatar || '🕵️';
    if (this.els.npcName) this.els.npcName.textContent = `聊天對象：${this.currentNpc?.name || '未知'}`;

    const allUnlocked = this.npcSlots.length > 0 && this.npcSlots.every(s => s.unlocked);

    let slotsHtml = this.npcSlots.map(slot => {
      if (slot.unlocked) {
        return `
          <div class="aichat-npc-slot unlocked">
            <div class="slot-label">${this.escapeHtml(slot.label)}</div>
            <div class="slot-value unlocked-text">✅ ${this.escapeHtml(slot.answer)}</div>
          </div>
        `;
      } else {
        return `
          <div class="aichat-npc-slot locked" title="自然閒聊中聊到相關話題即可解鎖！">
            <div class="slot-label">${this.escapeHtml(slot.label)}</div>
            <div class="slot-value locked-text">❓❓❓❓</div>
          </div>
        `;
      }
    }).join('');

    if (allUnlocked) {
      slotsHtml += `
        <div class="npc-victory-banner" style="grid-column: 1 / -1;">
          🎉 太棒了！您已在聊天中完整認識了 ${this.currentNpc.name}！點擊上方「🎲 換下一位 NPC」認識新朋友！
        </div>
      `;
    }

    if (this.els.npcSlotsContainer) {
      this.els.npcSlotsContainer.innerHTML = slotsHtml;
    }
  }

  deduplicatePhrases(text) {
    if (!text) return '';
    let str = text.replace(/\s+/g, ' ').trim();

    // 由短到長 (1 ~ 12 個單字) 骨牌式消除階梯累進重複與跳針重疊
    let changed = true;
    let guard = 0;
    while (changed && guard < 25) {
      changed = false;
      guard++;
      for (let wordsCount = 1; wordsCount <= 12; wordsCount++) {
        const pattern =
          wordsCount === 1
            ? /\b([\w']+)(?:[\s,.!?;:]+\1)+\b/gi
            : new RegExp(`\\b((?:[\\w']+[\\s,.!?;:]+){${wordsCount - 1}}[\\w']+)(?:[\\s,.!?;:]+\\1)+\\b`, 'gi');
        const next = str.replace(pattern, '$1');
        if (next !== str) {
          str = next;
          changed = true;
          break;
        }
      }
    }

    return str.trim();
  }

  applySpokenPunctuation(text) {
    if (!text) return '';
    let s = text.trim();

    // 1. 句首常見回應詞/招呼語後方自動補逗號
    s = s.replace(/^(yes|no|yeah|yep|nope|okay|ok|well|oh|ah|sure|actually|honestly|anyway|hello|hi|hey)\s+(?=[a-zA-Z])/i, (match, word) => {
      return `${word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()}, `;
    });

    // 2. 常見問候/道別/感謝後方若直接連著下一句，自動補句號分句
    s = s.replace(/\b([a-zA-Z']+)[ \t]+(thank you|thanks a lot|thanks)\b/gi, (m, prev, thx) => {
      if (/^(and|but|so|to|say|said|,|\.)$/i.test(prev)) return m;
      return `${prev}, ${thx.toLowerCase()}`;
    });

    s = s.replace(/\b(good morning|good afternoon|good evening|good night|nice to meet you|glad to meet you|thank you(?: very much| so much)?|thanks a lot|thanks|see you(?: tomorrow| later| soon)?)\s+(?=(?:see you|have a|how |what |where |when |why |who |do you|are you|can you|could you|will you|would you|i |i'm |i've |i'll |i'd |my |it |it's |we |let's ))/gi, (match, phrase) => {
      return `${phrase}. `;
    });

    // 3. 前半句陳述 + 後半句反問
    s = s.replace(/\b([a-zA-Z']+)\s+(how about you|what about you|and you|how are you(?: doing| today)?|how is your day|how's your day|what is your [\w\s]+|what's your [\w\s]+|what do you [\w\s]+|where do you [\w\s]+|where are you [\w\s]+|do you like [\w\s]+|do you have [\w\s]+)$/i, (match, prevWord, questionPart) => {
      if (/^(and|or|but|because|if|when|that|know|ask|asked|tell|told|wonder|see)$/i.test(prevWord)) {
        return match;
      }
      const capQuestion = questionPart.charAt(0).toUpperCase() + questionPart.slice(1);
      return `${prevWord}. ${capQuestion}`;
    });

    // 4. 確保句號、問號、驚嘆號後方的首字皆大寫
    s = s.replace(/([.?!]\s+)([a-z])/g, (m, sep, ch) => sep + ch.toUpperCase());

    // 5. 依據最後一個子句的語氣，自動補齊結尾 . 或 ?
    if (!/[.?!]$/.test(s)) {
      const clauses = s.split(/[.?!]+\s*/).filter(Boolean);
      const lastClause = (clauses[clauses.length - 1] || s).trim();
      const coreClause = lastClause.replace(/^(?:yes|no|yeah|yep|nope|okay|ok|well|oh|ah|sure|actually|honestly|anyway|hello|hi|hey|and|but|so|or|by the way)[,\s]+/i, '').trim();

      const isQuestion =
        /^(what|where|when|why|who|whom|whose|which|how|what's|where's|when's|who's|how's|is|are|am|was|were|do|does|did|can|could|would|will|should|may|might|have|has|had|aren't|isn't|don't|doesn't|didn't|can't|won't|haven't|hasn't|wouldn't|couldn't|shouldn't)\b/i.test(coreClause) ||
        /\b(how about you|what about you|and you|right|is it|isn't it|are you|aren't you|do you|don't you|did you|didn't you|can you|could you|will you|would you|or not)\s*$/i.test(coreClause);

      s += isQuestion ? '?' : '.';
    }

    return s;
  }

  formatSpeechTranscript(rawText, finalize = false) {
    if (!rawText) return '';
    let text = rawText.trim().replace(/\s+/g, ' ');

    // 0. 去除語音辨識重複跳針迴圈
    text = this.deduplicatePhrases(text);

    // 1. 首字大寫
    text = text.charAt(0).toUpperCase() + text.slice(1);

    // 2. 修正常見單字與語音未帶撇號的縮寫
    text = text.replace(/\bi\b/g, 'I');
    text = text.replace(/\bi'?m\b/gi, "I'm");
    text = text.replace(/\bi'?ve\b/gi, "I've");
    text = text.replace(/\bi'?ll\b/gi, "I'll");
    text = text.replace(/\bi'?d\b/gi, "I'd");
    text = text.replace(/\bdont\b/gi, "don't");
    text = text.replace(/\bdoesnt\b/gi, "doesn't");
    text = text.replace(/\bdidnt\b/gi, "didn't");
    text = text.replace(/\bcant\b/gi, "can't");
    text = text.replace(/\bwont\b/gi, "won't");
    text = text.replace(/\bisnt\b/gi, "isn't");
    text = text.replace(/\barent\b/gi, "aren't");
    text = text.replace(/\bwasnt\b/gi, "wasn't");
    text = text.replace(/\bwerent\b/gi, "weren't");
    text = text.replace(/\bhavent\b/gi, "haven't");
    text = text.replace(/\bhasnt\b/gi, "hasn't");
    text = text.replace(/\bwouldnt\b/gi, "wouldn't");
    text = text.replace(/\bcouldnt\b/gi, "couldn't");
    text = text.replace(/\bshouldnt\b/gi, "shouldn't");
    text = text.replace(/\bwhats\b/gi, "what's");
    text = text.replace(/\bthats\b/gi, "that's");
    text = text.replace(/\blets\b/gi, "let's");

    if (!finalize) {
      return text;
    }

    // 3. 自動進行口語智慧斷句與標點符號補齊
    return this.applySpokenPunctuation(text);
  }

  normalizeWordsForComparison(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .replace(/\bok\b/g, 'okay')
      .replace(/\bi'm\b/g, 'i am')
      .replace(/\byou're\b/g, 'you are')
      .replace(/\bwe're\b/g, 'we are')
      .replace(/\bthey're\b/g, 'they are')
      .replace(/\bhe's\b/g, 'he is')
      .replace(/\bshe's\b/g, 'she is')
      .replace(/\bit's\b/g, 'it is')
      .replace(/\bthat's\b/g, 'that is')
      .replace(/\bwhat's\b/g, 'what is')
      .replace(/\bwhere's\b/g, 'where is')
      .replace(/\bhow's\b/g, 'how is')
      .replace(/\blet's\b/g, 'let us')
      .replace(/\bi've\b/g, 'i have')
      .replace(/\bi'll\b/g, 'i will')
      .replace(/\bi'd\b/g, 'i would')
      .replace(/\bdon't\b/g, 'do not')
      .replace(/\bdoesn't\b/g, 'does not')
      .replace(/\bdidn't\b/g, 'did not')
      .replace(/\bcan't\b/g, 'cannot')
      .replace(/\bcannot\b/g, 'can not')
      .replace(/\bwon't\b/g, 'will not')
      .replace(/\bisn't\b/g, 'is not')
      .replace(/\baren't\b/g, 'are not')
      .replace(/\bwasn't\b/g, 'was not')
      .replace(/\bweren't\b/g, 'were not')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  isTrivialGrammarIssue(userText, grammar) {
    if (!grammar || !grammar.hasIssue || !grammar.improved) return true;

    const normUser = this.normalizeWordsForComparison(userText);
    const normOrig = this.normalizeWordsForComparison(grammar.userOriginal || userText);
    const normImproved = this.normalizeWordsForComparison(grammar.improved);

    // 若去除標點符號、大小寫與縮寫差異後，單字序列完全相同，代表 AI 只是挑剔標點符號或斷句
    if (normImproved === normUser || normImproved === normOrig) {
      return true;
    }

    // 若中文解釋只提到標點符號、逗號、句號、問號、大小寫，也直接過濾
    const exp = (grammar.explanationZh || '').trim();
    if (exp && /標點|逗號|句號|問號|驚嘆號|分號|大寫|大小寫/.test(exp) && !/時態|動詞|介係詞|單字|詞性|拼寫|複數|冠詞|語序|主詞|受詞/.test(exp)) {
      return true;
    }

    return false;
  }

  // ==================== 高精度 Gemini 原音錄製與辨識 ====================

  canUseAudioRecording() {
    return !!(
      !this.preferWebSpeechFallback &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const hasAudio = !!(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
    if (!hasAudio && !SpeechRecognition) {
      if (this.els.micBtn) {
        this.els.micBtn.title = '此瀏覽器不支援語音辨識';
        this.els.micBtn.classList.add('disabled');
      }
    }
  }

  async startAudioRecording() {
    this.cancelAnyRecording();

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
    } catch (err) {
      console.warn('getUserMedia failed:', err);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        alert('請允許瀏覽器存取麥克風權限，才能進行語音交談！');
        return;
      }
      // 其他硬體/瀏覽器相容性錯誤時，降級使用瀏覽器 SpeechRecognition
      this.startSpeechRecognition();
      return;
    }

    try {
      this.mediaStream = stream;
      this.audioChunks = [];
      this.recordingCancelled = false;
      this.isAudioRecording = true;
      this.isRecording = true;
      this.recordingStartTime = Date.now();

      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg'
      ];
      let selectedMime = '';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        selectedMime = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
      }

      const recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime })
        : new MediaRecorder(stream);
      this.mediaRecorder = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.audioChunks.push(e.data);
        }
      };

      recorder.onerror = (e) => {
        console.warn('MediaRecorder error:', e);
        this.cleanupAudioResources();
      };

      recorder.onstop = () => {
        const chunks = this.audioChunks;
        const wasCancelled = this.recordingCancelled;
        const actualMime = recorder.mimeType || selectedMime || 'audio/webm';
        const duration = Date.now() - this.recordingStartTime;

        this.cleanupAudioResources();

        if (wasCancelled || !chunks.length || duration < 300) {
          return;
        }

        const blob = new Blob(chunks, { type: actualMime });
        if (blob.size < 200) {
          return;
        }

        this.handleSendAudioMessage(blob);
      };

      // 啟動 Web Audio VAD (語音活動偵測 + 動態環境底噪校準)
      let analyser = null;
      let vadData = null;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
          if (this.audioCtx.state === 'suspended') {
            await this.audioCtx.resume().catch(() => {});
          }
          const source = this.audioCtx.createMediaStreamSource(stream);
          analyser = this.audioCtx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          vadData = new Uint8Array(analyser.fftSize);
        }
      } catch (e) {
        console.warn('AudioContext VAD unavailable, manual stop mode enabled:', e);
      }

      this.els.micBtn?.classList.add('recording');
      this.els.micCancelBtn?.classList.remove('hidden');
      if (this.els.input) {
        this.els.input.placeholder = '🎙️ 高精度錄音中 0:00… (請說英文，說完停頓約 2 秒將自動送出)';
      }

      recorder.start(250);

      let hasDetectedSpeech = false;
      let lastSpeechTime = Date.now();
      const noiseSamples = [];

      this.vadInterval = setInterval(() => {
        if (!this.isAudioRecording) return;

        const now = Date.now();
        const elapsed = now - this.recordingStartTime;
        const secs = Math.floor(elapsed / 1000);
        const timeStr = `0:${String(secs).padStart(2, '0')}`;

        if (analyser && vadData) {
          analyser.getByteTimeDomainData(vadData);
          let sumSq = 0;
          for (let i = 0; i < vadData.length; i++) {
            const norm = (vadData[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / vadData.length);

          if (elapsed < 350) {
            noiseSamples.push(rms);
          }
          const avgNoise = noiseSamples.length
            ? noiseSamples.reduce((a, b) => a + b, 0) / noiseSamples.length
            : 0.01;
          const speechThreshold = Math.min(0.075, Math.max(0.015, avgNoise * 2.4));

          if (rms > speechThreshold) {
            hasDetectedSpeech = true;
            lastSpeechTime = now;
          }

          if (this.els.input) {
            this.els.input.placeholder = hasDetectedSpeech
              ? `🗣️ 聆聽中 ${timeStr}… (停頓約 2 秒自動送出，或點擊停止)`
              : `🎙️ 等待您開口說英文 ${timeStr}… (點擊麥克風可手動送出)`;
          }

          // 說完停頓 2.0 秒自動結束並送出
          if (hasDetectedSpeech && (now - lastSpeechTime >= 2000) && elapsed >= 600) {
            this.stopAudioRecording(false);
            return;
          }

          // 8 秒都沒偵測到聲音自動取消，避免空錄
          if (!hasDetectedSpeech && elapsed >= 8000) {
            this.stopAudioRecording(true);
            if (this.els.input) {
              this.els.input.placeholder = '⚠️ 未偵測到語音，請靠近麥克風再試一次';
            }
            return;
          }
        } else if (this.els.input) {
          this.els.input.placeholder = `🎙️ 高精度錄音中 ${timeStr}… (說完請再點一次麥克風送出)`;
        }

        // 最長 30 秒安全上限
        if (elapsed >= 30000) {
          this.stopAudioRecording(false);
        }
      }, 100);
    } catch (err) {
      console.warn('MediaRecorder start failed, falling back to SpeechRecognition:', err);
      this.cleanupAudioResources();
      this.startSpeechRecognition();
    }
  }

  stopAudioRecording(cancel = false) {
    if (!this.isAudioRecording) return;
    this.recordingCancelled = cancel;
    if (this.vadInterval) {
      clearInterval(this.vadInterval);
      this.vadInterval = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch (e) {
        this.cleanupAudioResources();
      }
    } else {
      this.cleanupAudioResources();
    }
  }

  cleanupAudioResources() {
    if (this.vadInterval) {
      clearInterval(this.vadInterval);
      this.vadInterval = null;
    }
    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach(t => t.stop());
      } catch (e) {}
      this.mediaStream = null;
    }
    if (this.audioCtx) {
      try {
        this.audioCtx.close();
      } catch (e) {}
      this.audioCtx = null;
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.isAudioRecording = false;
    this.isRecording = false;
    this.els.micBtn?.classList.remove('recording');
    this.els.micCancelBtn?.classList.add('hidden');
    if (this.els.input && !this.els.input.placeholder.startsWith('⚠️')) {
      this.els.input.placeholder = '請輸入英文與 AI 導師交談… (支援語音輸入)';
    }
  }

  downsampleToMono16k(audioBuffer, targetRate = 16000) {
    const length = audioBuffer.length;
    const numChannels = audioBuffer.numberOfChannels;
    let mono;

    if (numChannels <= 1) {
      mono = audioBuffer.getChannelData(0);
    } else {
      mono = new Float32Array(length);
      for (let c = 0; c < numChannels; c++) {
        const chData = audioBuffer.getChannelData(c);
        for (let i = 0; i < length; i++) {
          mono[i] += chData[i] / numChannels;
        }
      }
    }

    const srcRate = audioBuffer.sampleRate;
    if (srcRate === targetRate) {
      return mono;
    }

    const ratio = srcRate / targetRate;
    const newLength = Math.max(1, Math.round(length / ratio));
    const resampled = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = mono[idx] || 0;
      const s1 = mono[Math.min(idx + 1, length - 1)] || s0;
      resampled[i] = s0 + (s1 - s0) * frac;
    }
    return resampled;
  }

  encodeWavPcm16(samples, sampleRate = 16000) {
    const dataBytes = samples.length * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return buffer;
  }

  arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 8192;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }

  async blobToGeminiAudio(blob) {
    const fallbackMime = (blob.type || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    try {
      const arrayBuffer = await blob.arrayBuffer();
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error('No AudioContext');

      const ctx = new AudioCtx();
      let audioBuffer;
      try {
        audioBuffer = await new Promise((resolve, reject) => {
          const p = ctx.decodeAudioData(arrayBuffer.slice(0), resolve, reject);
          if (p && typeof p.then === 'function') {
            p.then(resolve).catch(reject);
          }
        });
      } finally {
        ctx.close().catch(() => {});
      }

      const monoSamples = this.downsampleToMono16k(audioBuffer, 16000);
      const wavBuffer = this.encodeWavPcm16(monoSamples, 16000);
      return {
        base64: this.arrayBufferToBase64(wavBuffer),
        mimeType: 'audio/wav'
      };
    } catch (e) {
      console.warn('WAV conversion failed, using raw audio blob:', e);
      const rawBuf = await blob.arrayBuffer();
      return {
        base64: this.arrayBufferToBase64(rawBuf),
        mimeType: fallbackMime
      };
    }
  }

  // ==================== 備援方案：瀏覽器 SpeechRecognition ====================

  isProgressiveRevision(prevClean, currClean) {
    if (!prevClean || !currClean) return false;
    if (currClean === prevClean || currClean.startsWith(prevClean)) return true;

    const prevWords = prevClean.split(' ').filter(Boolean);
    const currWords = currClean.split(' ').filter(Boolean);
    if (prevWords.length === 0 || currWords.length < prevWords.length) return false;

    if (prevWords[0] === currWords[0]) {
      const currSet = new Set(currWords);
      const matchCount = prevWords.filter((w) => currSet.has(w)).length;
      if (matchCount / prevWords.length >= 0.6) {
        return true;
      }
    }
    return false;
  }

  extractTranscriptFromEvent(event) {
    if (!event || !event.results) return '';

    const finalPieces = [];
    let interimPiece = '';

    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      const transcript = (res[0]?.transcript || '').trim();
      if (!transcript) continue;

      if (res.isFinal) {
        if (finalPieces.length > 0) {
          const prev = finalPieces[finalPieces.length - 1];
          const prevClean = prev.toLowerCase().replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim();
          const currClean = transcript.toLowerCase().replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim();

          if (currClean === prevClean || prevClean.startsWith(currClean)) {
            continue;
          }

          if (this.isProgressiveRevision(prevClean, currClean)) {
            finalPieces[finalPieces.length - 1] = transcript;
            continue;
          }
        }
        finalPieces.push(transcript);
      } else {
        interimPiece = transcript;
      }
    }

    let finalCombined = finalPieces.join(' ').trim();

    if (interimPiece) {
      const finalClean = finalCombined.toLowerCase().replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim();
      const interimClean = interimPiece.toLowerCase().replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim();

      if (!finalClean) {
        return interimPiece;
      }
      if (interimClean === finalClean || finalClean.endsWith(interimClean) || finalClean.startsWith(interimClean)) {
        return finalCombined;
      }
      if (this.isProgressiveRevision(finalClean, interimClean)) {
        return interimPiece;
      }
      return `${finalCombined} ${interimPiece}`.trim();
    }

    return finalCombined;
  }

  resetSilenceTimer() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (!this.isRecording || this.isAudioRecording) return;

    this.silenceTimer = setTimeout(() => {
      const rawText = (this.els.input?.value || '').trim();
      if (rawText) {
        if (this.els.input) {
          this.els.input.value = this.formatSpeechTranscript(rawText, true);
        }
        this.stopSpeechRecognition();
        this.handleSendMessage();
      }
    }, 2200);
  }

  startSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('您的瀏覽器不支援語音辨識（建議使用 Chrome / Safari / Edge）。');
      return;
    }

    this.cancelAnyRecording();

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.lang = 'en-US';
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 3;

      this.recognition.onstart = () => {
        this.isRecording = true;
        this.isAudioRecording = false;
        this.els.micBtn?.classList.add('recording');
        this.els.micCancelBtn?.classList.remove('hidden');
        if (this.els.input) {
          this.els.input.placeholder = '🎙️ 正在聆聽… (停頓約 2 秒將自動送出)';
        }
      };

      this.recognition.onresult = (event) => {
        const text = this.extractTranscriptFromEvent(event);
        if (text && this.els.input) {
          this.els.input.value = this.formatSpeechTranscript(text, false);
        }
        this.resetSilenceTimer();
      };

      this.recognition.onerror = (err) => {
        if (err.error !== 'no-speech') {
          console.warn('Speech recognition error:', err);
          this.stopSpeechRecognition();
        }
      };

      this.recognition.onend = () => {
        const rawText = (this.els.input?.value || '').trim();
        if (this.isRecording && !this.isAudioRecording && rawText) {
          if (this.silenceTimer) {
            clearTimeout(this.silenceTimer);
            this.silenceTimer = null;
          }
          this.silenceTimer = setTimeout(() => {
            if (this.els.input) {
              this.els.input.value = this.formatSpeechTranscript(rawText, true);
            }
            this.stopSpeechRecognition();
            this.handleSendMessage();
          }, 1200);
        } else if (this.isRecording) {
          this.stopSpeechRecognition();
        }
      };

      this.recognition.start();
    } catch (e) {
      console.warn('SpeechRecognition start failed:', e);
      this.stopSpeechRecognition();
    }
  }

  toggleSpeechRecognition() {
    if (this.isGenerating) return;

    if (this.isRecording) {
      if (this.isAudioRecording) {
        this.stopAudioRecording(false);
        return;
      }
      const rawText = (this.els.input?.value || '').trim();
      this.stopSpeechRecognition();
      if (rawText) {
        if (this.els.input) {
          this.els.input.value = this.formatSpeechTranscript(rawText, true);
        }
        this.handleSendMessage();
      }
      return;
    }

    if (!this.apiKey) {
      alert('請先點擊右上角「⚙️ 設定」填入您的 Gemini API Key，即可開始 AI 語音交談！');
      this.openSettingsModal();
      return;
    }

    if (this.canUseAudioRecording()) {
      this.startAudioRecording();
    } else {
      this.startSpeechRecognition();
    }
  }

  stopSpeechRecognition() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    this.isRecording = false;
    if (this.recognition) {
      try {
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.stop();
      } catch (e) {}
      this.recognition = null;
    }
    this.els.micBtn?.classList.remove('recording');
    this.els.micCancelBtn?.classList.add('hidden');
    if (this.els.input) {
      this.els.input.placeholder = '請輸入英文與 AI 導師交談… (支援語音輸入)';
    }
  }

  cancelAnyRecording() {
    if (this.isAudioRecording) {
      this.stopAudioRecording(true);
    } else {
      this.stopSpeechRecognition();
    }
  }

  // ==================== 設定與初始化 ====================

  openSettingsModal() {
    if (this.els.modalApiKeyInput) {
      this.els.modalApiKeyInput.value = this.apiKey;
    }
    this.els.settingsModal?.classList.remove('hidden');
  }

  closeSettingsModal() {
    this.els.settingsModal?.classList.add('hidden');
  }

  saveSettingsFromModal() {
    const key = (this.els.modalApiKeyInput?.value || '').trim();
    const model = DEFAULT_MODEL;

    if (!key) {
      alert('請填入 Gemini API Key！');
      return;
    }

    this.apiKey = key;
    this.modelName = model;
    localStorage.setItem(STORAGE_KEY_API_KEY, this.apiKey);
    localStorage.setItem(STORAGE_KEY_MODEL, this.modelName);

    this.closeSettingsModal();
    alert('✅ AI 設定已儲存！');
  }

  start() {
    // 若記憶體中尚無訊息，優先從 localStorage 還原上次未清空的對話紀錄
    if (this.messages.length === 0) {
      const restored = this.loadChatSession();
      if (restored) {
        this.renderNpcDossier();
        this.renderMessages();
        return;
      }
    }

    if (this.currentTopic === 'npc_mystery' && !this.currentNpc) {
      this.pickRandomNpc();
    }
    this.renderNpcDossier();

    if (this.messages.length === 0) {
      this.sendGreeting();
    } else {
      this.renderMessages();
    }
  }

  sendGreeting() {
    const topic = CHAT_TOPICS.find(t => t.id === this.currentTopic) || CHAT_TOPICS[0];
    const isBeginner = this.difficulty === 'beginner';

    if (this.currentTopic === 'npc_mystery') {
      if (!this.currentNpc) this.pickRandomNpc();
      this.renderNpcDossier();
    } else {
      this.renderNpcDossier();
    }

    let greeting = "";
    if (this.currentTopic === 'npc_mystery') {
      const npcFirstName = this.currentNpc.name.split(' ')[0];
      if (isBeginner) {
        if (npcFirstName === 'Chloe') greeting = "Hi! I'm Chloe. Nice to meet you! How's your day going?";
        else if (npcFirstName === 'Marcus') greeting = "Hello! I'm Marcus. Glad to meet you! What are you doing today?";
        else if (npcFirstName === 'Sophie') greeting = "Hi! I'm Sophie. Nice to meet you! How are you doing today?";
        else if (npcFirstName === 'Leo') greeting = "Hey! I'm Leo. Nice to meet you! Having a good day?";
        else greeting = `Hi there! I'm ${npcFirstName}. Great to meet you! How are you today?`;
      } else {
        if (npcFirstName === 'Chloe') greeting = "Hello! I'm Chloe. Lovely to meet you! Just taking a quick break with a warm drink. How is your day going so far?";
        else if (npcFirstName === 'Marcus') greeting = "Hey there! I'm Marcus. Great to meet you! Taking a breather after a busy morning. How is everything with you?";
        else if (npcFirstName === 'Sophie') greeting = "Hi there! I'm Sophie. Wonderful to meet you! Just finished reviewing some notes. What brings you by today?";
        else if (npcFirstName === 'Leo') greeting = "Hey! I'm Leo. Awesome to meet you! Just stretching my legs after coding at my desk. How's your day going?";
        else greeting = `Hello! I'm ${npcFirstName}. It's a pleasure to meet you! How are you doing today?`;
      }
    } else if (isBeginner) {
      if (topic.id === 'cafe') {
        greeting = "Hi! Welcome! What would you like to drink? (Coffee, tea, or water?)";
      } else if (topic.id === 'interview') {
        greeting = "Hello! Nice to meet you. What is your name?";
      } else if (topic.id === 'airport') {
        greeting = "Hello! Where are you flying today?";
      } else if (topic.id === 'hotel') {
        greeting = "Hi! Welcome to our hotel. Do you have a reservation?";
      } else {
        greeting = "Hi! Nice to meet you! How are you doing today?";
      }
    } else {
      if (topic.id === 'cafe') {
        greeting = "Hi, welcome to Central Perk Cafe! What can I get started for you today?";
      } else if (topic.id === 'interview') {
        greeting = "Hello! Thanks for coming in today. Could you briefly introduce yourself and tell me why you're interested in this position?";
      } else if (topic.id === 'airport') {
        greeting = "Good day! Welcome to border inspection. May I please see your passport and boarding pass?";
      } else if (topic.id === 'hotel') {
        greeting = "Good afternoon, welcome to Grand Hyatt. Are you checking in today?";
      } else {
        greeting = "Hello there! I'm your AI English Tutor. We can chat about anything you like! What's on your mind today?";
      }
    }

    this.messages.push({
      role: 'model',
      text: greeting
    });
    this.saveChatSession();
    this.renderMessages();
    if (this.autoSpeak) {
      this.speakText(greeting, this.getVoiceGender());
    }
  }

  // ==================== 對話發送 (流暢純對話，不即時等待糾正) ====================

  async handleSendMessage() {
    if (this.isGenerating) return;
    let text = (this.els.input?.value || '').trim();
    if (!text) return;

    text = this.formatSpeechTranscript(text, true);

    if (!this.apiKey) {
      alert('請先點擊右上角「⚙️ 設定」填入您的 Gemini API Key！');
      this.openSettingsModal();
      return;
    }

    this.els.input.value = '';
    this.cancelAnyRecording();

    this.messages.push({
      role: 'user',
      text: text
    });
    this.saveChatSession();
    this.renderMessages();

    this.isGenerating = true;
    this.updateSendButtonState();
    this.messages.push({
      role: 'model',
      text: 'Thinking...',
      isLoading: true
    });
    this.renderMessages();

    try {
      const responseData = await this.callGeminiApi();
      this.messages.pop();

      this.applyNpcUnlocks(responseData.unlockedKeys);

      this.messages.push({
        role: 'model',
        text: responseData.reply
      });
      this.saveChatSession();
      this.renderMessages();

      if (this.autoSpeak && responseData.reply) {
        this.speakText(responseData.reply, this.getVoiceGender());
      }
    } catch (err) {
      this.messages.pop();
      console.error('Gemini API call failed:', err);
      this.messages.push({
        role: 'model',
        text: `⚠️ 回應失敗：${err.message || '連線錯誤'}。\n請點右上角 ⚙️ 檢查您的 Gemini API Key 是否正確。`,
        isError: true
      });
      this.renderMessages();
    } finally {
      this.isGenerating = false;
      this.updateSendButtonState();
    }
  }

  async handleSendAudioMessage(audioBlob) {
    if (this.isGenerating) return;

    if (!this.apiKey) {
      alert('請先點擊右上角「⚙️ 設定」填入您的 Gemini API Key！');
      this.openSettingsModal();
      return;
    }

    this.isGenerating = true;
    this.updateSendButtonState();

    const userMsg = {
      role: 'user',
      text: '🎙️ 正在高精準辨識語音…',
      isTranscribing: true
    };
    const loadingMsg = {
      role: 'model',
      text: 'Thinking...',
      isLoading: true
    };
    this.messages.push(userMsg, loadingMsg);
    this.renderMessages();

    try {
      const { base64, mimeType } = await this.blobToGeminiAudio(audioBlob);
      const responseData = await this.callGeminiAudioApi(base64, mimeType);

      const transcript = (responseData.transcript || '').trim();
      const isEmptySpeech = !transcript || /^\[?(?:inaudible|silence|no speech|empty)\]?$/i.test(transcript);

      if (isEmptySpeech) {
        this.messages = this.messages.filter(m => m !== userMsg && m !== loadingMsg);
        this.renderMessages();
        if (this.els.input) {
          this.els.input.placeholder = '⚠️ 沒有聽清楚您的語音，請靠近麥克風再說一次';
        }
        return;
      }

      userMsg.text = transcript;
      delete userMsg.isTranscribing;

      const loadingIdx = this.messages.indexOf(loadingMsg);
      if (loadingIdx !== -1) {
        this.messages.splice(loadingIdx, 1);
      }

      this.applyNpcUnlocks(responseData.unlockedKeys);

      this.messages.push({
        role: 'model',
        text: responseData.reply
      });
      this.saveChatSession();
      this.renderMessages();

      if (this.autoSpeak && responseData.reply) {
        this.speakText(responseData.reply, this.getVoiceGender());
      }
    } catch (err) {
      console.error('Gemini audio API call failed:', err);
      this.messages = this.messages.filter(m => m !== userMsg && m !== loadingMsg);

      const msg = String(err?.message || '');
      if (/mime|audio|unsupported|inlineData/i.test(msg)) {
        this.preferWebSpeechFallback = true;
        this.messages.push({
          role: 'model',
          text: `⚠️ 目前模型端點不支援原音格式 (${msg})，已自動切換為瀏覽器語音辨識模式，請再點擊一次麥克風說話。`,
          isError: true
        });
      } else {
        this.messages.push({
          role: 'model',
          text: `⚠️ 語音對話失敗：${msg || '連線錯誤'}。\n請點右上角 ⚙️ 檢查您的 Gemini API Key 或網路連線。`,
          isError: true
        });
      }
      this.renderMessages();
    } finally {
      this.isGenerating = false;
      this.updateSendButtonState();
    }
  }

  applyNpcUnlocks(unlockedKeys) {
    if (this.currentTopic === 'npc_mystery' && Array.isArray(unlockedKeys)) {
      let hasNewUnlock = false;
      unlockedKeys.forEach(k => {
        const slot = this.npcSlots.find(s => s.key === k && !s.unlocked);
        if (slot) {
          slot.unlocked = true;
          hasNewUnlock = true;
        }
      });
      if (hasNewUnlock) {
        this.renderNpcDossier();
      }
    }
  }

  updateSendButtonState() {
    if (this.els.sendBtn) {
      this.els.sendBtn.disabled = this.isGenerating;
      this.els.sendBtn.textContent = this.isGenerating ? '傳送中…' : '傳送';
    }
  }

  buildGeminiContents(excludeLatestUser = false) {
    const validMsgs = this.messages.filter(m => !m.isLoading && !m.isTranscribing && !m.isError && m.text);
    const list = excludeLatestUser && validMsgs.length > 0 && validMsgs[validMsgs.length - 1].role === 'user'
      ? validMsgs.slice(0, -1)
      : validMsgs;

    // 保留最多 40 則訊息（若超過 40 則，永遠保留開頭前 4 則介紹與問候 + 最近 36 則訊息）
    const selected = list.length > 40
      ? [...list.slice(0, 4), ...list.slice(-36)]
      : list;

    const contents = [];
    for (const m of selected) {
      const role = m.role === 'user' ? 'user' : 'model';
      if (contents.length === 0 && role === 'model') {
        contents.push({
          role: 'user',
          parts: [{ text: '(Start conversation and greet me in character)' }]
        });
      }
      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts[0].text += `\n${m.text}`;
      } else {
        contents.push({
          role,
          parts: [{ text: m.text }]
        });
      }
    }

    return contents;
  }

  buildConversationMemoryNote() {
    const validMsgs = this.messages.filter(m => !m.isLoading && !m.isTranscribing && !m.isError && m.text);
    if (validMsgs.length <= 2) return '';

    const askedByAi = validMsgs
      .filter(m => m.role === 'model')
      .map(m => m.text)
      .slice(0, -1);

    const userShared = validMsgs
      .filter(m => m.role === 'user')
      .slice(0, -1)
      .map(m => m.text);

    if (askedByAi.length === 0 && userShared.length === 0) return '';

    return `
CONVERSATION MEMORY & CONTINUITY (CRITICAL - DO NOT REPEAT QUESTIONS):
- You are already in the middle of an ongoing conversation (${Math.floor(validMsgs.length / 2)} turns completed).
- Questions/statements you ALREADY said earlier (DO NOT ask these again):
${askedByAi.slice(-8).map((q, i) => `  ${i + 1}. "${q}"`).join('\n')}
${userShared.length > 0 ? `- Facts/messages the user ALREADY told you earlier:\n${userShared.slice(-8).map((u, i) => `  ${i + 1}. "${u}"`).join('\n')}` : ''}
- STRICT ANTI-REPETITION RULE: NEVER re-ask "How are you?", "How was your day?", "How's your day going?", "What is your name?", or any question you already asked above! Always remember what the user told you and move the conversation forward naturally.`;
  }

  buildChatSystemPrompt(isAudioMode = false) {
    const topic = CHAT_TOPICS.find(t => t.id === this.currentTopic) || CHAT_TOPICS[0];
    const diffConfig = DIFFICULTY_LEVELS[this.difficulty] || DIFFICULTY_LEVELS.beginner;
    const memoryNote = this.buildConversationMemoryNote();

    const audioInstruction = isAudioMode ? `
AUDIO TRANSCRIPTION TASK (HIGH ACCURACY):
- The user's latest turn is an audio clip of them speaking English (possibly with an East Asian / non-native accent).
- Listen closely to the audio waveform AND use the conversation context to decode the exact English words they meant to say (e.g. distinguish homophones or accented vowels from context).
- Output "transcript" as the VERBATIM English sentence the speaker actually said, with natural capitalization and punctuation.
- CRITICAL: Do NOT silently rewrite or fix the speaker's grammar errors in "transcript" (keep their actual grammar/tense/word choices intact so they can optionally review them later).
- If the audio contains only silence, breathing, or unintelligible background noise with no recognizable English words, set "transcript": "" and "reply": "".` : '';

    if (this.currentTopic === 'npc_mystery') {
      const secretSummary = this.npcSlots.map(s => `- ${s.key} (${s.label}): ${s.answer} [Background Detail: ${s.clue}] Status: ${s.unlocked ? 'ALREADY UNLOCKED' : 'STILL HIDDEN (????)'}`).join('\n');
      const npcFirstName = this.currentNpc.name.split(' ')[0];

      return `You are roleplaying as ${npcFirstName} in a friendly, relaxed, and natural English conversation.
You are an authentic, warm person having a casual everyday chat with the user.

Your personal background & details (KEEP IN MIND, DO NOT RECITE OR FORCE UNLESS IT NATURALLY COMES UP):
${secretSummary}

CONVERSATION STYLE & CORE RULES:
1. FOCUS ON NATURAL CASUAL CHIT-CHAT (SMALL TALK FIRST):
   - Talk like an authentic, friendly peer chatting in a coffee shop or over lunch.
   - React warmly and naturally to what the user says (show empathy, laugh, comment on daily topics).
   - DO NOT turn this into a guessing game, quiz show, or interrogation!
   - NEVER say "Can you guess what I do?", "Guess my hobby!", or "Ask me about my secrets!".
2. ORGANIC INFORMATION SHARING:
   - Only mention your job, hobbies, pet, or favorites when the user asks about them or when it naturally connects to what you are talking about.
   - If the user asks directly, answer truthfully and cheerfully in your own voice, then bounce a relevant follow-up question back to the user.
3. BACKGROUND DISCOVERY MECHANIC:
   - When the user asks about, discusses, or mentions a topic that matches any of your still-hidden secret items, answer naturally and include that item's key in the JSON "unlockedKeys" array.
   - If the user hasn't touched upon any secret items in this turn, return "unlockedKeys": [].
4. STRICT DIFFICULTY LEVEL INSTRUCTIONS:
${diffConfig.prompt}
${memoryNote}
${audioInstruction}
5. You MUST return your answer STRICTLY as a valid JSON object without markdown fences, with this structure:
{
  ${isAudioMode ? '"transcript": "Verbatim English transcription of what the user said in the audio clip",' : ''}
  "reply": "Your conversational English reply (warm, authentic small talk, continuing the conversation without repeating past questions).",
  "unlockedKeys": ["key1"]
}`;
    }

    return `You are a supportive, friendly AI English Conversational Partner.
Role context: You are roleplaying as ${topic.prompt}.

STRICT DIFFICULTY LEVEL INSTRUCTIONS:
${diffConfig.prompt}
${memoryNote}
${audioInstruction}

Core Conversation Rules:
1. Always respond in English appropriate for the chosen difficulty level and stay in character.
2. Focus purely on having a fluent, natural conversation—do NOT include grammar feedback in your reply.
3. Output your answer STRICTLY as a valid JSON object without markdown code blocks:
{
  ${isAudioMode ? '"transcript": "Verbatim English transcription of what the user said in the audio clip",' : ''}
  "reply": "Your English reply in the roleplay context, remembering the full conversation history and never repeating already-asked questions."
}`;
  }

  async callGeminiApi() {
    const systemPrompt = this.buildChatSystemPrompt(false);
    const recentHistory = this.buildGeminiContents(false);

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelName)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const bodyData = {
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      contents: recentHistory,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.6,
        maxOutputTokens: 450
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyData)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg = errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`;
      throw new Error(errMsg);
    }

    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
      throw new Error('API 未回傳有效文字內容');
    }

    try {
      const cleaned = candidateText.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        reply: parsed.reply || candidateText,
        unlockedKeys: parsed.unlockedKeys || []
      };
    } catch (e) {
      return {
        reply: candidateText,
        unlockedKeys: []
      };
    }
  }

  async callGeminiAudioApi(audioBase64, mimeType) {
    const systemPrompt = this.buildChatSystemPrompt(true);
    const contents = this.buildGeminiContents(false);

    // 確保 role 嚴格交替 (user -> model -> user)
    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents.push({
        role: 'model',
        parts: [{ text: '(Listening)' }]
      });
    }

    contents.push({
      role: 'user',
      parts: [
        {
          inlineData: {
            mimeType: mimeType || 'audio/wav',
            data: audioBase64
          }
        },
        {
          text: 'Transcribe the English speech in the audio verbatim with natural punctuation, then respond naturally in character as JSON.'
        }
      ]
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelName)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const bodyData = {
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      contents,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
        maxOutputTokens: 500
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyData)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg = errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`;
      throw new Error(errMsg);
    }

    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
      throw new Error('API 未回傳有效文字內容');
    }

    const cleaned = candidateText.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      transcript: parsed.transcript || '',
      reply: parsed.reply || '',
      unlockedKeys: parsed.unlockedKeys || []
    };
  }

  // ==================== 按需文法糾正 (使用者主動點擊按鈕才執行) ====================

  async checkMessageGrammar(msgIdx) {
    const msg = this.messages[msgIdx];
    if (!msg || msg.role !== 'user' || msg.isTranscribing) return;

    if (!this.apiKey) {
      alert('請先點擊右上角「⚙️ 設定」填入您的 Gemini API Key！');
      this.openSettingsModal();
      return;
    }

    // 若已檢查過，點擊按鈕可展開/收合糾正卡片
    if (msg.grammarChecked) {
      msg.grammarCollapsed = !msg.grammarCollapsed;
      this.saveChatSession();
      this.renderMessages(false);
      return;
    }

    if (msg.isCheckingGrammar) return;

    // 尋找上一句 AI 對話作為語意上下文
    let prevAiText = '';
    for (let i = msgIdx - 1; i >= 0; i--) {
      const m = this.messages[i];
      if (m && m.role === 'model' && !m.isLoading && !m.isError && m.text) {
        prevAiText = m.text;
        break;
      }
    }

    msg.isCheckingGrammar = true;
    msg.grammarError = null;
    this.renderMessages(false);

    try {
      const diffConfig = DIFFICULTY_LEVELS[this.difficulty] || DIFFICULTY_LEVELS.beginner;
      const systemPrompt = `You are a helpful, encouraging English Grammar & Speaking Coach.
Target learner level: ${diffConfig.name}.

Analyze the user's spoken English sentence in context and give practical improvement feedback ONLY if needed.
RULES:
1. The user spoke through a microphone (Speech-to-Text). NEVER flag or correct punctuation, commas, periods, question marks, capitalization, or contractions.
2. NEVER flag natural casual spoken fragments (e.g. "Just feeling tired", "Pretty good", "Not much", "Yes, I do").
3. Set "hasIssue": true ONLY if there is an actual spoken grammar mistake (wrong tense, missing/wrong verb, wrong preposition, wrong word choice, or unnatural word order).
4. Keep "improved" natural, conversational, and appropriate for ${diffConfig.name} level.
5. Output STRICTLY valid JSON without markdown code blocks:
{
  "hasIssue": true/false,
  "userOriginal": "the user sentence or null if no issue",
  "improved": "natural native English version or null if no issue",
  "explanationZh": "繁體中文簡要說明（說明為什麼這樣改更自然正確，切勿挑剔標點符號與大小寫）or null"
}`;

      const userPrompt = prevAiText
        ? `Previous AI message (context): "${prevAiText}"\nUser's reply to check: "${msg.text}"`
        : `User's sentence to check: "${msg.text}"`;

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelName)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3,
            maxOutputTokens: 350
          }
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`);
      }

      const data = await res.json();
      const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!candidateText) {
        throw new Error('API 未回傳有效內容');
      }

      const cleaned = candidateText.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      const validGrammar = !this.isTrivialGrammarIssue(msg.text, parsed) ? parsed : null;

      msg.isCheckingGrammar = false;
      msg.grammarChecked = true;
      msg.grammarCollapsed = false;
      msg.grammar = validGrammar;
      this.saveChatSession();
      this.renderMessages(false);
    } catch (err) {
      console.error('Grammar check failed:', err);
      msg.isCheckingGrammar = false;
      msg.grammarError = err.message || '檢查失敗，請稍後再試';
      this.renderMessages(false);
    }
  }

  // ==================== 訊息畫面渲染 ====================

  renderGrammarCardHtml(m) {
    if (m.grammarError) {
      return `
        <div class="aichat-grammar-card error">
          <div class="grammar-error-text">⚠️ 糾正失敗：${this.escapeHtml(m.grammarError)}</div>
        </div>
      `;
    }

    if (m.role === 'user') {
      if (!m.grammarChecked || m.grammarCollapsed) return '';
      if (m.grammar && m.grammar.improved) {
        return `
          <div class="aichat-grammar-card">
            <div class="grammar-title">💡 英語導師筆記 (Grammar & Polish)</div>
            ${m.grammar.userOriginal ? `<div class="grammar-orig"><strong>原句：</strong>${this.escapeHtml(m.grammar.userOriginal)}</div>` : ''}
            <div class="grammar-suggest">
              <strong>推薦說法：</strong>✨ ${this.escapeHtml(m.grammar.improved)}
              <button type="button" class="aichat-play-btn aichat-grammar-play-btn" data-text="${this.escapeHtml(m.grammar.improved)}" title="朗讀推薦說法">🔊</button>
            </div>
            ${m.grammar.explanationZh ? `<div class="grammar-explain">${this.escapeHtml(m.grammar.explanationZh)}</div>` : ''}
          </div>
        `;
      }
      return `
        <div class="aichat-grammar-card perfect">
          <div class="grammar-perfect-text">✅ 表達很棒！這句文法與用字都很自然。</div>
        </div>
      `;
    }

    // 相容舊版已儲存在 AI 訊息上的 grammar 筆記
    if (m.grammar && m.grammar.improved) {
      return `
        <div class="aichat-grammar-card">
          <div class="grammar-title">💡 英語導師筆記 (Grammar & Polish)</div>
          ${m.grammar.userOriginal ? `<div class="grammar-orig"><strong>原句：</strong>${this.escapeHtml(m.grammar.userOriginal)}</div>` : ''}
          <div class="grammar-suggest"><strong>推薦說法：</strong>✨ ${this.escapeHtml(m.grammar.improved)}</div>
          ${m.grammar.explanationZh ? `<div class="grammar-explain">${this.escapeHtml(m.grammar.explanationZh)}</div>` : ''}
        </div>
      `;
    }

    return '';
  }

  renderMessages(scrollToBottom = true) {
    if (!this.els.messageList) return;

    this.els.messageList.innerHTML = this.messages.map((m, idx) => {
      const isUser = m.role === 'user';
      if (m.isLoading) {
        return `
          <div class="aichat-msg aichat-msg-model">
            <div class="aichat-avatar">🤖</div>
            <div class="aichat-bubble loading-dots">
              <span>●</span><span>●</span><span>●</span>
            </div>
          </div>
        `;
      }

      const grammarHtml = this.renderGrammarCardHtml(m);
      const avatarIcon = isUser ? '👤' : (this.currentTopic === 'npc_mystery' && this.currentNpc ? this.currentNpc.avatar : '🤖');

      let userCorrectBtnLabel = '✍️ 糾正';
      if (m.isCheckingGrammar) userCorrectBtnLabel = '⏳ 糾正中…';
      else if (m.grammarChecked) userCorrectBtnLabel = m.grammarCollapsed ? '💡 查看糾正' : '🔼 收合糾正';

      return `
        <div class="aichat-msg ${isUser ? 'aichat-msg-user' : 'aichat-msg-model'}">
          <div class="aichat-avatar">${avatarIcon}</div>
          <div class="aichat-bubble-wrapper">
            <div class="aichat-bubble ${m.isTranscribing ? 'transcribing' : ''}">
              <div class="aichat-text">${this.escapeHtml(m.text)}</div>
              ${!isUser ? `
                <button type="button" class="aichat-play-btn" data-idx="${idx}" title="朗讀此句">🔊 朗讀</button>
              ` : ''}
            </div>
            ${isUser && !m.isTranscribing ? `
              <div class="aichat-user-actions">
                <button type="button" class="aichat-correct-btn ${m.grammarChecked ? 'checked' : ''}" data-idx="${idx}" ${m.isCheckingGrammar ? 'disabled' : ''}>${userCorrectBtnLabel}</button>
              </div>
            ` : ''}
            ${grammarHtml}
          </div>
        </div>
      `;
    }).join('');

    this.els.messageList.querySelectorAll('.aichat-play-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const directText = e.currentTarget.getAttribute('data-text');
        if (directText) {
          this.speakText(directText, 'female');
          return;
        }
        const idx = Number(e.currentTarget.getAttribute('data-idx'));
        const msg = this.messages[idx];
        if (msg?.text) {
          this.speakText(msg.text, this.getVoiceGender());
        }
      });
    });

    this.els.messageList.querySelectorAll('.aichat-correct-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = Number(e.currentTarget.getAttribute('data-idx'));
        this.checkMessageGrammar(idx);
      });
    });

    if (scrollToBottom) {
      this.els.messageList.scrollTop = this.els.messageList.scrollHeight;
    }
  }

  speakText(text, gender = null) {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const diffConfig = DIFFICULTY_LEVELS[this.difficulty] || DIFFICULTY_LEVELS.beginner;

    const u = new SpeechSynthesisUtterance(text.trim());
    u.lang = 'en-US';
    u.rate = diffConfig.speechRate || 0.85;

    const targetGender = gender || this.getVoiceGender();
    const voice = pickVoiceForGender(targetGender);
    if (voice) {
      u.voice = voice;
      if (voice.lang) u.lang = voice.lang;
    }

    window.speechSynthesis.speak(u);
  }

  escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
      .replace(/\n/g, '<br/>');
  }
}
