import { VocabularyService, primaryEnglish, lookupWord, imageUrl } from './vocabulary.js';
import { lookupPronunciation, speak, playAudio } from './dictionary.js';
import { SentencesPractice } from './sentences.js?v=2.9.0';
import { AiChatPractice } from './aichat.js?v=2.9.0';
import { APP_VERSION } from './version.js?v=2.9.0';

const vocabulary = new VocabularyService();

const screens = {
  setup: document.getElementById('screen-setup'),
  quiz: document.getElementById('screen-quiz'),
  sentences: document.getElementById('screen-sentences'),
  aichat: document.getElementById('screen-aichat')
};

let sentencesPractice = null;
let aiChatPractice = null;

const els = {
  levelSelect: document.getElementById('level-select'),
  levelPoolText: document.getElementById('level-pool-text'),
  questionSlider: document.getElementById('question-slider'),
  questionCountText: document.getElementById('question-count-text'),
  startBtn: document.getElementById('start-btn'),
  loading: document.getElementById('loading'),
  sessionInfo: document.getElementById('session-info'),
  scoreText: document.getElementById('score-text'),
  questionText: document.getElementById('question-text'),
  phoneticPlaceholder: document.getElementById('phonetic-placeholder'),
  phoneticText: document.getElementById('phonetic-text'),
  rootsSection: document.getElementById('roots-section'),
  rootsWrap: document.getElementById('roots-wrap'),
  rootHint: document.getElementById('root-hint'),
  typingPanel: document.getElementById('typing-panel'),
  choicePanel: document.getElementById('choice-panel'),
  imageChoicePanel: document.getElementById('image-choice-panel'),
  imageOptionButtons: Array.from(document.querySelectorAll('.image-option-btn')),
  directionRow: document.getElementById('direction-row'),
  directionLabel: document.getElementById('direction-label'),
  answerInput: document.getElementById('answer-input'),
  submitBtn: document.getElementById('submit-btn'),
  nextBtn: document.getElementById('next-btn'),
  playBtn: document.getElementById('play-btn'),
  dictBtn: document.getElementById('dict-btn'),
  feedbackPanel: document.getElementById('feedback-panel'),
  feedbackText: document.getElementById('feedback-text'),
  restartBtn: document.getElementById('restart-btn'),
  optionButtons: Array.from(document.querySelectorAll('.option-btn')),
  quizTitle: document.getElementById('quiz-title'),
  promptLabel: document.getElementById('prompt-label')
};

let settings = null;
let current = null;
let correctCount = 0;
let answeredCount = 0;
let answered = false;
let pronunciationRevealed = false;
let currentPronunciation = null;
let correctChoiceIndex = -1;

function getMode() {
  return document.querySelector('input[name="mode"]:checked')?.value || 'typing';
}

function getDirection() {
  return document.querySelector('input[name="direction"]:checked')?.value || 'ctoE';
}

function showScreen(name, updateHistory = true) {
  if (name !== 'aichat') {
    aiChatPractice?.cancelAnyRecording?.();
  }
  Object.values(screens).forEach((s) => s?.classList.add('hidden'));
  if (screens[name]) {
    screens[name].classList.remove('hidden');
  }
  if (updateHistory) {
    if (name !== 'setup') {
      history.pushState({ screen: name }, '', `#${name}`);
    } else {
      if (history.state?.screen && history.state.screen !== 'setup') {
        history.replaceState({ screen: 'setup' }, '', '#setup');
      }
    }
  }
}

function isImageMode() {
  return getMode() === 'image';
}

function updateSetupForMode() {
  const imageMode = isImageMode();
  els.directionRow?.classList.toggle('hidden', imageMode);
  els.directionLabel?.classList.toggle('hidden', imageMode);
}

function updateLevelInfo() {
  const level = els.levelSelect.value;
  vocabulary.setLevel(level);
  updateSetupForMode();

  const imageMode = isImageMode();
  const available = imageMode
    ? vocabulary.countWithImagesForCurrentLevel
    : vocabulary.countForCurrentLevel;
  const max = Math.min(30, available);

  if (imageMode) {
    els.levelPoolText.textContent =
      available > 0
        ? `圖像記憶：此難度共有 ${available} 個配有圖片的單字`
        : '此難度尚無圖像單字，請選 A1／B1 或換模式';
  } else {
    els.levelPoolText.textContent =
      available > 0
        ? `此難度題庫共有 ${available} 個單字`
        : '此難度尚無單字，請換其他等級';
  }

  els.questionSlider.max = String(Math.max(1, max));
  if (Number(els.questionSlider.value) > max) els.questionSlider.value = String(max);
  els.questionCountText.textContent = `${els.questionSlider.value} 題`;
  els.startBtn.disabled = available <= 0;
}

function readSettings() {
  return {
    level: els.levelSelect.value,
    questionCount: Number(els.questionSlider.value),
    mode: getMode(),
    direction: getDirection()
  };
}

function startQuiz() {
  document.getElementById('vocab-modal')?.classList.add('hidden');
  settings = readSettings();
  const isImage = settings.mode === 'image';
  const sessionMode = isImage ? 'image' : 'default';

  if (!vocabulary.canStartSession(settings.level, settings.questionCount, sessionMode)) {
    alert(
      isImage
        ? '無法建立挑戰，請確認該難度有配圖單字（請選 A1 或 B1）。'
        : '無法建立挑戰，請確認該難度有足夠單字。'
    );
    return;
  }

  const poolSize = isImage
    ? vocabulary.countWithImagesForCurrentLevel
    : vocabulary.countForCurrentLevel;

  if ((settings.mode === 'choice' || isImage) && poolSize < 4) {
    alert(
      isImage
        ? '圖像記憶至少需要 4 個配圖單字，請選 A1 或 B1。'
        : '選擇題模式至少需要 4 個單字，請換難度或改用輸入模式。'
    );
    return;
  }

  if (!vocabulary.startSession(settings.level, settings.questionCount, sessionMode)) {
    alert('無法開始挑戰，請重新選擇。');
    return;
  }

  correctCount = 0;
  answeredCount = 0;
  answered = false;
  updateScoreDisplay();

  const isEtoC = settings.direction === 'EtoC';
  const isChoice = settings.mode === 'choice';

  if (isImage) {
    els.quizTitle.textContent = '圖像記憶測試';
    els.promptLabel.textContent = '請選出與英文單字相符的圖片：';
  } else {
    els.quizTitle.textContent = isChoice
      ? isEtoC
        ? '英翻中 選擇題'
        : '中翻英 選擇題'
      : isEtoC
        ? '英翻中'
        : '中翻英';

    els.promptLabel.textContent = isChoice
      ? isEtoC
        ? '請選出正確的中文翻譯：'
        : '請選出正確的英文翻譯：'
      : isEtoC
        ? '請輸入中文翻譯：'
        : '請輸入英文翻譯：';
  }

  els.typingPanel.classList.toggle('hidden', isChoice || isImage);
  els.choicePanel.classList.toggle('hidden', !isChoice);
  els.imageChoicePanel.classList.toggle('hidden', !isImage);
  els.playBtn.classList.toggle('hidden', isChoice);
  els.dictBtn.classList.toggle('hidden', isChoice || isImage);
  els.phoneticPlaceholder.parentElement?.classList.toggle('hidden', isImage);

  showScreen('quiz');
  showNextQuestion();
}

function updateSessionInfo() {
  // sessionAnswered 在 getNextQuestion() 後已代表「目前第幾題」（1-based）
  const currentNum = Math.min(vocabulary.sessionAnswered, vocabulary.sessionTotal);
  els.sessionInfo.textContent = `${vocabulary.currentLevel}　挑戰 ${vocabulary.sessionTotal} 題　第 ${currentNum} / ${vocabulary.sessionTotal} 題`;
}

function updateScoreDisplay() {
  const total = vocabulary.sessionTotal || 0;
  els.scoreText.textContent = `得分：${correctCount} / ${total}`;
}

function resetPronunciationDisplay() {
  pronunciationRevealed = false;
  currentPronunciation = null;
  els.phoneticPlaceholder.classList.remove('hidden');
  els.phoneticText.classList.add('hidden');
  els.phoneticText.textContent = '';
  els.rootsSection.classList.add('hidden');
  els.rootsWrap.innerHTML = '';
  els.rootHint.textContent = '';
  els.dictBtn.disabled = true;
}

function buildRootsPanel(item) {
  if (!item?.Roots?.length) {
    els.rootsSection.classList.add('hidden');
    return;
  }

  els.rootsSection.classList.remove('hidden');
  els.rootsWrap.innerHTML = '';

  item.Roots.forEach((root, idx) => {
    if (!root?.Part?.trim()) return;
    if (idx > 0) {
      const plus = document.createElement('span');
      plus.className = 'root-plus';
      plus.textContent = ' + ';
      els.rootsWrap.appendChild(plus);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'root-btn';
    btn.textContent = root.Part;
    btn.addEventListener('click', () => {
      els.rootHint.textContent = root.Hint
        ? `「${root.Part}」→ ${root.Hint}`
        : `「${root.Part}」`;
      speak(root.Part);
    });
    els.rootsWrap.appendChild(btn);
  });
}

function revealPronunciationDisplay(item) {
  pronunciationRevealed = true;
  els.phoneticPlaceholder.classList.add('hidden');

  const phonetic =
    currentPronunciation?.phonetic?.trim() || item?.Phonetic?.trim() || '';
  els.phoneticText.textContent = phonetic || '（暫無音標）';
  els.phoneticText.classList.remove('hidden');
  els.dictBtn.disabled = !currentPronunciation?.dictionaryUrl;
  buildRootsPanel(item);
}

async function onPlayClick() {
  if (!current) return;
  const word = lookupWord(current);
  if (!word) return;

  els.playBtn.disabled = true;
  try {
    if (!currentPronunciation) {
      currentPronunciation = await lookupPronunciation(word);
      if (current.Phonetic) currentPronunciation.phonetic = current.Phonetic;
      if (current.AudioUrl) currentPronunciation.audioUrl = current.AudioUrl;
    }
    revealPronunciationDisplay(current);
    await playAudio(word, currentPronunciation.audioUrl);
  } catch {
    revealPronunciationDisplay(current);
    speak(word);
  } finally {
    els.playBtn.disabled = false;
  }
}

function showNextQuestion() {
  if (vocabulary.isSessionComplete) {
    showSessionComplete();
    return;
  }

  current = vocabulary.getNextQuestion();
  updateSessionInfo();

  if (!current) {
    showSessionComplete();
    return;
  }

  answered = false;
  els.feedbackPanel.classList.add('hidden');
  els.nextBtn.disabled = true;
  resetPronunciationDisplay();

  currentPronunciation = null;
  const word = lookupWord(current);
  const currentItem = current;
  if (word) {
    lookupPronunciation(word).then((info) => {
      if (current === currentItem) {
        currentPronunciation = info;
        if (currentItem.Phonetic) currentPronunciation.phonetic = currentItem.Phonetic;
        if (currentItem.AudioUrl) currentPronunciation.audioUrl = currentItem.AudioUrl;
        if (answered && !els.feedbackPanel.classList.contains('hidden')) {
          refreshFeedback(currentItem);
        }
      }
    }).catch(() => {});
  }

  const isImage = settings.mode === 'image';

  let question = '';
  if (isImage) {
    question = primaryEnglish(current);
  } else {
    question = current.Chinese || '';
    if (settings.mode === 'typing') {
      const target = primaryEnglish(current);
      if (target) {
        question += ` (${'_'.repeat(target.length)})`;
      }
    }
  }

  els.questionText.textContent = question;

  els.playBtn.disabled = !lookupWord(current);
  els.rootsSection.classList.toggle('hidden', isImage);

  if (settings.mode === 'typing') {
    els.answerInput.value = '';
    els.answerInput.disabled = false;
    els.submitBtn.disabled = false;
    els.answerInput.focus();
  } else if (isImage) {
    showImageChoiceOptions();
  } else {
    showChoiceOptions();
  }
}

function showImageChoiceOptions() {
  const distractors = vocabulary.getImageDistractors(current, 3);
  const allItems = [current, ...distractors];
  const shuffled = [...allItems].sort(() => Math.random() - 0.5);
  correctChoiceIndex = shuffled.indexOf(current);

  els.imageOptionButtons.forEach((btn, i) => {
    const item = shuffled[i];
    const img = btn.querySelector('img');
    if (!item || !img) {
      btn.classList.add('hidden');
      return;
    }
    const url = imageUrl(item);
    btn.classList.remove('hidden', 'correct', 'wrong');
    btn.disabled = false;
    img.src = url;
    img.alt = '';
  });
}

function onImageOptionClick(e) {
  if (answered || !current) return;
  const btn = e.currentTarget;
  const index = Number(btn.dataset.index);
  if (Number.isNaN(index)) return;

  const word = lookupWord(current);
  const isCorrect = index === correctChoiceIndex;
  els.imageOptionButtons.forEach((b) => (b.disabled = true));
  els.imageOptionButtons[correctChoiceIndex]?.classList.add('correct');
  if (!isCorrect) btn.classList.add('wrong');

  const chinese = current.Chinese?.trim() || '';
  if (chinese) {
    els.questionText.textContent = `${primaryEnglish(current)} — ${chinese}`;
  }

  showFeedback(isCorrect, '', { imageMode: true });

  if (word) speak(word);

  els.nextBtn.disabled = false;
}

function showChoiceOptions() {
  const isEtoC = settings.direction === 'EtoC';
  const distractors = vocabulary.getDistractors(current, 3);
  const allItems = [current, ...distractors];
  const shuffled = [...allItems].sort(() => Math.random() - 0.5);
  correctChoiceIndex = shuffled.indexOf(current);

  els.optionButtons.forEach((btn, i) => {
    const item = shuffled[i];
    if (!item) {
      btn.classList.add('hidden');
      return;
    }
    btn.classList.remove('hidden', 'correct', 'wrong');
    btn.disabled = false;
    btn.textContent = isEtoC ? item.Chinese : primaryEnglish(item);
  });
}

function refreshFeedback(item) {
  if (!answered || !item || item !== current) return;
  const isImage = settings.mode === 'image';
  const isCorrect = els.feedbackPanel.classList.contains('ok');
  let correctDisplay = '';
  if (settings.direction === 'EtoC') {
    correctDisplay = item.Chinese;
  } else {
    correctDisplay = primaryEnglish(item);
  }
  showFeedback(isCorrect, correctDisplay, { imageMode: isImage, isRefresh: true });
}

function showFeedback(isCorrect, correctDisplay, options = {}) {
  if (!options.isRefresh) {
    answered = true;
    answeredCount++;
    if (isCorrect) correctCount++;
    updateScoreDisplay();
  }

  els.feedbackPanel.classList.remove('hidden', 'ok', 'err');
  els.feedbackPanel.classList.add(isCorrect ? 'ok' : 'err');

  if (options.imageMode) {
    const chinese = current?.Chinese?.trim() || '';
    const chineseHint = chinese ? `　中文：${chinese}` : '';
    let feedbackHtml = isCorrect
      ? `<span style="font-weight:bold;">✓ 正確！</span>${chineseHint}`
      : `<span style="font-weight:bold;">✗ 不正確，綠框為正確圖片。</span>${chineseHint}`;

    if (currentPronunciation && currentPronunciation.example) {
      feedbackHtml += `<div style="margin-top:6px;font-size:0.92rem;opacity:0.85;font-style:italic;">例句：${currentPronunciation.example}</div>`;
    }
    els.feedbackText.innerHTML = feedbackHtml;
    return;
  }

  const phoneticHint =
    (currentPronunciation?.phonetic || current?.Phonetic || els.phoneticText.textContent) &&
    (currentPronunciation?.phonetic || current?.Phonetic || els.phoneticText.textContent) !== '（暫無音標）'
      ? `　音標：${currentPronunciation?.phonetic || current?.Phonetic || els.phoneticText.textContent}`
      : '';

  let feedbackHtml = isCorrect
    ? `<span style="font-weight:bold;">✓ 正確！做得很好。</span>${phoneticHint ? `<span style="margin-left:10px;">${phoneticHint}</span>` : ''}`
    : `<span style="font-weight:bold;">✗ 不正確。</span>參考答案：<span style="font-weight:bold;text-decoration:underline;">${correctDisplay}</span>${phoneticHint ? `<span style="margin-left:10px;">${phoneticHint}</span>` : ''}`;

  if (currentPronunciation && currentPronunciation.example) {
    feedbackHtml += `<div style="margin-top:6px;font-size:0.92rem;opacity:0.85;font-style:italic;">例句：${currentPronunciation.example}</div>`;
  }

  els.feedbackText.innerHTML = feedbackHtml;
}

function submitTypingAnswer() {
  if (answered || !current) return;

  const word = lookupWord(current);
  let result;
  if (settings.direction === 'EtoC') {
    result = vocabulary.checkChineseAnswer(current, els.answerInput.value);
  } else {
    result = vocabulary.checkAnswer(current, els.answerInput.value);
  }

  showFeedback(result.isCorrect, result.correctDisplay);
  if (word) speak(word);
  els.answerInput.disabled = true;
  els.submitBtn.disabled = true;
  els.nextBtn.disabled = false;
  els.nextBtn.focus();
}

function onOptionClick(e) {
  if (answered || !current) return;
  const btn = e.currentTarget;
  const index = Number(btn.dataset.index);
  if (Number.isNaN(index)) return;

  const word = lookupWord(current);
  const isCorrect = index === correctChoiceIndex;
  els.optionButtons.forEach((b) => (b.disabled = true));
  els.optionButtons[correctChoiceIndex]?.classList.add('correct');
  if (!isCorrect) btn.classList.add('wrong');

  const correctDisplay =
    settings.direction === 'EtoC' ? current.Chinese : primaryEnglish(current);

  showFeedback(isCorrect, correctDisplay);

  if (word) speak(word);

  els.nextBtn.disabled = false;
}

function showSessionComplete() {
  els.questionText.textContent = '挑戰完成！';
  resetPronunciationDisplay();
  els.answerInput.disabled = true;
  els.submitBtn.disabled = true;
  els.nextBtn.disabled = true;
  els.playBtn.disabled = true;
  els.optionButtons.forEach((b) => {
    b.disabled = true;
    b.textContent = '';
  });
  els.imageOptionButtons.forEach((b) => {
    b.disabled = true;
    b.classList.remove('correct', 'wrong');
    const img = b.querySelector('img');
    if (img) {
      img.src = '';
      img.alt = '';
    }
  });

  const total = vocabulary.sessionTotal;
  alert(`本次共 ${total} 題，答對 ${correctCount} 題。\n得分：${correctCount} / ${total}`);
}

async function displayAppVersion() {
  const el = document.getElementById('app-version');
  if (!el) return;
  try {
    const res = await fetch(`js/version.js?ts=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const text = await res.text();
      const match = text.match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
      if (match?.[1]) {
        el.textContent = `版本 ${match[1]}`;
        return;
      }
    }
  } catch {
    // offline fallback
  }
  el.textContent = `版本 ${APP_VERSION}`;
}

async function checkForServiceWorkerUpdate() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    await reg.update();
    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  } catch {
    // ignore
  }
}

async function init() {
  showScreen('setup');
  await displayAppVersion();
  checkForServiceWorkerUpdate();

  // 常用句子與 AI 導師不依賴單字題庫，先初始化避免按鈕無反應

  try {
    sentencesPractice = new SentencesPractice({
      container: screens.sentences,
      onBack: () => showScreen('setup')
    });
  } catch (err) {
    console.error('常用 1000 句初始化失敗', err);
  }

  try {
    if (screens.aichat) {
      aiChatPractice = new AiChatPractice({
        container: screens.aichat,
        onBack: () => showScreen('setup')
      });
    }
  } catch (err) {
    console.error('AI 導師預先初始化失敗', err);
  }

  try {
    if (els.levelPoolText) els.levelPoolText.textContent = '載入單字題庫中…';
    await vocabulary.load('words.json');
  } catch (err) {
    console.warn('載入題庫失敗', err);
  } finally {
    els.loading?.classList.add('hidden');
  }

  const total = Object.values(vocabulary.countByLevel).reduce((a, b) => a + b, 0);
  if (total === 0) {
    if (els.startBtn) els.startBtn.disabled = true;
    if (els.levelPoolText) els.levelPoolText.textContent = '找不到題庫，單字練習無法使用；導讀與 1000 句練習仍可使用。';
    showScreen('setup');
    return;
  }

  if (els.levelSelect) {
    els.levelSelect.innerHTML = '';
    const activeLevels = CEFR_LEVELS.filter(level => (vocabulary.countByLevel[level] || 0) > 0);
    activeLevels.forEach((level) => {
      const opt = document.createElement('option');
      opt.value = level;
      opt.textContent = level;
      if (level === 'B1') opt.selected = true;
      els.levelSelect.appendChild(opt);
    });
  }

  // 退出確認機制：在首頁推進一層狀態，按返回時提示確認
  try {
    history.replaceState({ screen: 'setup_root' }, '', '#root');
    history.pushState({ screen: 'setup' }, '', '#setup');
  } catch (e) {}

  window.addEventListener('popstate', (e) => {
    // 1. 若單字測驗設定彈窗打開中，返回鍵優先關閉彈窗
    const vocabModal = document.getElementById('vocab-modal');
    if (vocabModal && !vocabModal.classList.contains('hidden')) {
      vocabModal.classList.add('hidden');
      history.pushState({ screen: 'setup' }, '', '#setup');
      return;
    }

    // 2. 若 AI 設定彈窗打開中，返回鍵優先關閉彈窗
    const aichatModal = document.getElementById('aichat-modal');
    if (aichatModal && !aichatModal.classList.contains('hidden')) {
      aichatModal.classList.add('hidden');
      history.pushState({ screen: 'aichat' }, '', '#aichat');
      return;
    }

    // 3. 若 1200 句清單彈窗打開中，返回鍵優先關閉彈窗
    const sentModal = document.getElementById('sent-modal');
    if (sentModal && !sentModal.classList.contains('hidden')) {
      sentModal.classList.add('hidden');
      history.pushState({ screen: 'sentences' }, '', '#sentences');
      return;
    }

    const target = e.state?.screen;

    // 4. 若在首頁按返回 (退到了 setup_root)
    if (!target || target === 'setup_root') {
      const confirmExit = confirm('確定要退出應用程式嗎？');
      if (confirmExit) {
        history.back(); // 真正離開
      } else {
        history.pushState({ screen: 'setup' }, '', '#setup'); // 留住不退出
      }
      return;
    }

    showScreen(target, false);
  });

  updateLevelInfo();
  updateSetupForMode();
  showScreen('setup', false);
}

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

els.levelSelect?.addEventListener('change', updateLevelInfo);
document.querySelectorAll('input[name="mode"]').forEach((input) => {
  input.addEventListener('change', updateLevelInfo);
});
els.questionSlider?.addEventListener('input', () => {
  els.questionCountText.textContent = `${els.questionSlider.value} 題`;
});
els.startBtn?.addEventListener('click', startQuiz);
els.restartBtn?.addEventListener('click', () => {
  vocabulary.clearSession();
  showScreen('setup');
  updateLevelInfo();
});
els.submitBtn?.addEventListener('click', submitTypingAnswer);
els.nextBtn?.addEventListener('click', showNextQuestion);
els.playBtn?.addEventListener('click', onPlayClick);
els.dictBtn?.addEventListener('click', () => {
  if (currentPronunciation?.dictionaryUrl) {
    window.open(currentPronunciation.dictionaryUrl, '_blank', 'noopener');
  }
});
els.answerInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (!answered) submitTypingAnswer();
    else showNextQuestion();
  }
});
els.optionButtons.forEach((btn) => btn.addEventListener('click', onOptionClick));
els.imageOptionButtons.forEach((btn) => btn.addEventListener('click', onImageOptionClick));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    window.location.reload();
  });
}

init();



const sentencesOpenBtn = document.getElementById('sentences-open-btn');
if (sentencesOpenBtn) {
  const handleSentencesOpen = async (e) => {
    if (e) e.preventDefault();
    console.log('sentences-open-btn clicked');

    try {
      const warmup = new SpeechSynthesisUtterance('');
      warmup.volume = 0;
      window.speechSynthesis?.speak(warmup);
    } catch (err) {}

    showScreen('sentences');

    try {
      if (!sentencesPractice) {
        sentencesPractice = new SentencesPractice({
          container: screens.sentences,
          onBack: () => showScreen('setup')
        });
      }
      await sentencesPractice.loadData();
      sentencesPractice.start();
    } catch (err) {
      console.error('常用 1000 句開啟失敗', err);
      alert('常用 1000 句載入失敗: ' + (err?.message || err));
    }
  };

  sentencesOpenBtn.addEventListener('click', handleSentencesOpen);
  sentencesOpenBtn.addEventListener('touchend', handleSentencesOpen);
} else {
  console.error('sentences-open-btn not found in DOM');
}



const aichatOpenBtn = document.getElementById('aichat-open-btn');
if (aichatOpenBtn) {
  const handleAiChatOpen = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    console.log('aichat-open-btn clicked');

    try {
      const warmup = new SpeechSynthesisUtterance('');
      warmup.volume = 0;
      window.speechSynthesis?.speak(warmup);
    } catch (err) {}

    showScreen('aichat');

    try {
      if (!aiChatPractice) {
        aiChatPractice = new AiChatPractice({
          container: screens.aichat,
          onBack: () => showScreen('setup')
        });
      }
      aiChatPractice.start();
    } catch (err) {
      console.error('AI 導師開啟失敗', err);
      alert('AI 導師開啟失敗: ' + (err?.message || err));
    }
  };

  aichatOpenBtn.addEventListener('click', handleAiChatOpen);
  aichatOpenBtn.addEventListener('touchend', handleAiChatOpen);
} else {
  console.error('aichat-open-btn not found in DOM');
}

const vocabOpenBtn = document.getElementById('vocab-open-btn');
const vocabModal = document.getElementById('vocab-modal');
const vocabModalClose = document.getElementById('vocab-modal-close');

vocabOpenBtn?.addEventListener('click', () => {
  updateLevelInfo();
  vocabModal?.classList.remove('hidden');
});

vocabModalClose?.addEventListener('click', () => {
  vocabModal?.classList.add('hidden');
});
