/* ============================================
   CalorieFlow — Application Logic
   ============================================ */

(function () {
  'use strict';

  // ─── Constants ──────────────────────────────────
  const STORAGE_KEYS = {
    ENTRIES: 'calorieflow_entries',
    SETTINGS: 'calorieflow_settings',
  };

  const DEFAULT_SETTINGS = {
    calorieGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatGoal: 65,
  };

  const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];

  // ─── State ──────────────────────────────────────
  let currentDate = getTodayString();
  let editingEntryId = null;

  // ─── DOM Elements ───────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    headerDate: $('#header-date'),
    dateLabel: $('#date-label'),
    datePrev: $('#date-prev'),
    dateNext: $('#date-next'),
    settingsModal: $('#settings-modal'),
    btnSettings: $('#btn-settings'),
    settingsClose: $('#settings-close'),
    saveSettings: $('#save-settings'),
    goalCalories: $('#goal-calories'),
    goalProtein: $('#goal-protein'),
    goalCarbs: $('#goal-carbs'),
    goalFat: $('#goal-fat'),
    addModal: $('#add-modal'),
    addModalTitle: $('#add-modal-title'),
    fabAdd: $('#fab-add'),
    addClose: $('#add-close'),
    saveEntry: $('#save-entry'),
    foodName: $('#food-name'),
    mealType: $('#meal-type'),
    foodCalories: $('#food-calories'),
    foodProtein: $('#food-protein'),
    foodCarbs: $('#food-carbs'),
    foodFat: $('#food-fat'),
    calConsumed: $('#cal-consumed'),
    calRemaining: $('#cal-remaining'),
    ringCalories: $('#ring-calories'),
    proteinConsumed: $('#protein-consumed'),
    carbsConsumed: $('#carbs-consumed'),
    fatConsumed: $('#fat-consumed'),
    barProtein: $('#bar-protein'),
    barCarbs: $('#bar-carbs'),
    barFat: $('#bar-fat'),
    emptyState: $('#empty-state'),
    weeklyChart: $('#weekly-chart'),
    toast: $('#toast'),
  };

  // ─── LocalStorage Helpers ───────────────────────
  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveEntries(entries) {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(settings) {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }

  // ─── Date Helpers ───────────────────────────────
  function getTodayString() {
    return formatDateString(new Date());
  }

  function formatDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatDisplayDate(str) {
    const today = getTodayString();
    if (str === today) return 'Today';

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (str === formatDateString(yesterday)) return 'Yesterday';

    const date = parseDate(str);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  function shiftDate(dateStr, days) {
    const d = parseDate(dateStr);
    d.setDate(d.getDate() + days);
    return formatDateString(d);
  }

  // ─── Generate unique IDs ───────────────────────
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ─── Toast Notification ────────────────────────
  let toastTimeout;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.classList.remove('visible');
    }, 2500);
  }

  // ─── Confirmation Dialog ───────────────────────
  function showConfirm(message) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'confirm-overlay';
      overlay.innerHTML = `
        <div class="confirm-box">
          <p>${message}</p>
          <div class="confirm-actions">
            <button class="btn-cancel" id="confirm-no">Cancel</button>
            <button class="btn-danger" id="confirm-yes">Delete</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      overlay.querySelector('#confirm-yes').addEventListener('click', () => {
        overlay.remove();
        resolve(true);
      });
      overlay.querySelector('#confirm-no').addEventListener('click', () => {
        overlay.remove();
        resolve(false);
      });
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.remove();
          resolve(false);
        }
      });
    });
  }

  // ─── SVG Gradient Injection ─────────────────────
  function injectRingGradient() {
    const svg = document.querySelector('.stat-ring');
    if (!svg) return;
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `
      <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f97316" />
        <stop offset="100%" stop-color="#ef4444" />
      </linearGradient>
    `;
    svg.insertBefore(defs, svg.firstChild);
  }

  // ─── Render Functions ───────────────────────────
  function getEntriesForDate(dateStr) {
    const all = loadEntries();
    return all[dateStr] || [];
  }

  function setEntriesForDate(dateStr, entries) {
    const all = loadEntries();
    if (entries.length === 0) {
      delete all[dateStr];
    } else {
      all[dateStr] = entries;
    }
    saveEntries(all);
  }

  function calculateTotals(entries) {
    return entries.reduce(
      (acc, e) => ({
        calories: acc.calories + (e.calories || 0),
        protein: acc.protein + (e.protein || 0),
        carbs: acc.carbs + (e.carbs || 0),
        fat: acc.fat + (e.fat || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  function updateStats() {
    const entries = getEntriesForDate(currentDate);
    const totals = calculateTotals(entries);
    const settings = loadSettings();

    // Animate calorie number
    animateNumber(els.calConsumed, totals.calories);
    const remaining = Math.max(0, settings.calorieGoal - totals.calories);
    els.calRemaining.textContent = remaining.toLocaleString();

    // Ring
    const circumference = 2 * Math.PI * 52; // r=52
    const pct = Math.min(totals.calories / settings.calorieGoal, 1);
    els.ringCalories.style.strokeDashoffset = circumference * (1 - pct);

    // Macros
    els.proteinConsumed.textContent = Math.round(totals.protein);
    els.carbsConsumed.textContent = Math.round(totals.carbs);
    els.fatConsumed.textContent = Math.round(totals.fat);

    const pPct = Math.min((totals.protein / settings.proteinGoal) * 100, 100);
    const cPct = Math.min((totals.carbs / settings.carbsGoal) * 100, 100);
    const fPct = Math.min((totals.fat / settings.fatGoal) * 100, 100);

    els.barProtein.style.width = pPct + '%';
    els.barCarbs.style.width = cPct + '%';
    els.barFat.style.width = fPct + '%';
  }

  function animateNumber(el, target) {
    const current = parseInt(el.textContent.replace(/,/g, '')) || 0;
    if (current === target) return;

    const duration = 600;
    const start = performance.now();

    function step(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(current + (target - current) * eased);
      el.textContent = value.toLocaleString();
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  function renderEntries() {
    const entries = getEntriesForDate(currentDate);

    // Clear all meal entry containers
    MEAL_TYPES.forEach((meal) => {
      const container = $(`#${meal}-entries`);
      container.innerHTML = '';
    });

    // Calculate per-meal totals
    const mealTotals = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };

    entries.forEach((entry, idx) => {
      const container = $(`#${entry.meal}-entries`);
      if (!container) return;

      mealTotals[entry.meal] += entry.calories || 0;

      const div = document.createElement('div');
      div.className = 'meal-entry';
      div.style.animationDelay = `${idx * 50}ms`;
      div.innerHTML = `
        <div class="entry-info">
          <div class="entry-name">${escapeHTML(entry.name)}</div>
          <div class="entry-macros">P: ${entry.protein || 0}g · C: ${entry.carbs || 0}g · F: ${entry.fat || 0}g</div>
        </div>
        <span class="entry-cal">${(entry.calories || 0).toLocaleString()} kcal</span>
        <button class="entry-delete" data-id="${entry.id}" aria-label="Delete entry" title="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      `;

      container.appendChild(div);
    });

    // Update meal totals
    MEAL_TYPES.forEach((meal) => {
      $(`#${meal}-total`).textContent = `${mealTotals[meal].toLocaleString()} kcal`;
    });

    // Toggle empty state
    if (entries.length === 0) {
      els.emptyState.classList.remove('hidden');
    } else {
      els.emptyState.classList.add('hidden');
    }
  }

  function renderWeeklyChart() {
    const chart = els.weeklyChart;
    chart.innerHTML = '';

    const settings = loadSettings();
    const today = getTodayString();
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Get start of current week (Sunday)
    const todayDate = new Date();
    const startOfWeek = new Date(todayDate);
    startOfWeek.setDate(todayDate.getDate() - todayDate.getDay());

    let maxCal = settings.calorieGoal;

    // Pre-calculate for max
    const weekData = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const dateStr = formatDateString(d);
      const entries = getEntriesForDate(dateStr);
      const totals = calculateTotals(entries);
      weekData.push({ dateStr, totals, dayIndex: d.getDay() });
      if (totals.calories > maxCal) maxCal = totals.calories;
    }

    weekData.forEach((wd) => {
      const isToday = wd.dateStr === today;
      const pct = maxCal > 0 ? (wd.totals.calories / maxCal) * 100 : 0;
      const overGoal = wd.totals.calories > settings.calorieGoal;

      const wrapper = document.createElement('div');
      wrapper.className = 'weekly-bar-wrapper';
      wrapper.innerHTML = `
        <span class="weekly-bar-cal">${wd.totals.calories > 0 ? wd.totals.calories : ''}</span>
        <div class="weekly-bar-track">
          <div class="weekly-bar-fill ${isToday ? 'today' : ''} ${overGoal ? 'over-goal' : ''}" style="height: 0%"></div>
        </div>
        <span class="weekly-bar-label ${isToday ? 'today-label' : ''}">${dayLabels[wd.dayIndex]}</span>
      `;
      chart.appendChild(wrapper);

      // Animate bar
      requestAnimationFrame(() => {
        setTimeout(() => {
          wrapper.querySelector('.weekly-bar-fill').style.height = pct + '%';
        }, wd.dayIndex * 80);
      });
    });
  }

  function renderAll() {
    updateStats();
    renderEntries();
    renderWeeklyChart();
    updateDateDisplay();
  }

  function updateDateDisplay() {
    els.dateLabel.textContent = formatDisplayDate(currentDate);

    const today = new Date();
    els.headerDate.textContent = today.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    // Disable next button if current date is today
    const isToday = currentDate === getTodayString();
    els.dateNext.disabled = isToday;
    els.dateNext.style.opacity = isToday ? '0.3' : '1';
  }

  // ─── Escape HTML ────────────────────────────────
  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ─── Modal Helpers ──────────────────────────────
  function openModal(modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function resetAddForm() {
    els.foodName.value = '';
    els.mealType.value = 'breakfast';
    els.foodCalories.value = '';
    els.foodProtein.value = '';
    els.foodCarbs.value = '';
    els.foodFat.value = '';
    editingEntryId = null;
    els.addModalTitle.textContent = 'Add Food Entry';
    els.saveEntry.textContent = 'Add Entry';
  }

  // ─── Event Handlers ─────────────────────────────

  // Settings
  els.btnSettings.addEventListener('click', () => {
    const settings = loadSettings();
    els.goalCalories.value = settings.calorieGoal;
    els.goalProtein.value = settings.proteinGoal;
    els.goalCarbs.value = settings.carbsGoal;
    els.goalFat.value = settings.fatGoal;
    openModal(els.settingsModal);
  });

  els.settingsClose.addEventListener('click', () => closeModal(els.settingsModal));

  els.saveSettings.addEventListener('click', () => {
    const settings = {
      calorieGoal: parseInt(els.goalCalories.value) || DEFAULT_SETTINGS.calorieGoal,
      proteinGoal: parseInt(els.goalProtein.value) || DEFAULT_SETTINGS.proteinGoal,
      carbsGoal: parseInt(els.goalCarbs.value) || DEFAULT_SETTINGS.carbsGoal,
      fatGoal: parseInt(els.goalFat.value) || DEFAULT_SETTINGS.fatGoal,
    };
    saveSettings(settings);
    closeModal(els.settingsModal);
    renderAll();
    showToast('✅ Settings saved');
  });

  // Add Entry
  els.fabAdd.addEventListener('click', () => {
    resetAddForm();
    openModal(els.addModal);
    setTimeout(() => els.foodName.focus(), 100);
  });

  els.addClose.addEventListener('click', () => {
    closeModal(els.addModal);
    resetAddForm();
  });

  els.saveEntry.addEventListener('click', () => {
    const name = els.foodName.value.trim();
    if (!name) {
      els.foodName.focus();
      showToast('⚠️ Please enter a food name');
      return;
    }

    const calories = Math.max(0, parseInt(els.foodCalories.value) || 0);
    const protein = Math.max(0, parseFloat(els.foodProtein.value) || 0);
    const carbs = Math.max(0, parseFloat(els.foodCarbs.value) || 0);
    const fat = Math.max(0, parseFloat(els.foodFat.value) || 0);

    const entries = getEntriesForDate(currentDate);

    if (editingEntryId) {
      // Edit existing
      const idx = entries.findIndex((e) => e.id === editingEntryId);
      if (idx !== -1) {
        entries[idx] = {
          ...entries[idx],
          name,
          meal: els.mealType.value,
          calories,
          protein,
          carbs,
          fat,
        };
      }
      showToast('✏️ Entry updated');
    } else {
      // Add new
      entries.push({
        id: generateId(),
        name,
        meal: els.mealType.value,
        calories,
        protein,
        carbs,
        fat,
        timestamp: Date.now(),
      });
      showToast('🔥 Entry added');
    }

    setEntriesForDate(currentDate, entries);
    closeModal(els.addModal);
    resetAddForm();
    renderAll();
  });

  // Delete Entry (delegated)
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.entry-delete');
    if (!btn) return;

    const id = btn.dataset.id;
    const confirmed = await showConfirm('Delete this entry?');
    if (!confirmed) return;

    const entries = getEntriesForDate(currentDate);
    const filtered = entries.filter((e) => e.id !== id);
    setEntriesForDate(currentDate, filtered);
    renderAll();
    showToast('🗑️ Entry deleted');
  });

  // Edit entry on click (on entry-info)
  document.addEventListener('click', (e) => {
    const entryEl = e.target.closest('.meal-entry');
    if (!entryEl || e.target.closest('.entry-delete')) return;

    const id = entryEl.querySelector('.entry-delete').dataset.id;
    const entries = getEntriesForDate(currentDate);
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;

    editingEntryId = id;
    els.foodName.value = entry.name;
    els.mealType.value = entry.meal;
    els.foodCalories.value = entry.calories || '';
    els.foodProtein.value = entry.protein || '';
    els.foodCarbs.value = entry.carbs || '';
    els.foodFat.value = entry.fat || '';
    els.addModalTitle.textContent = 'Edit Food Entry';
    els.saveEntry.textContent = 'Save Changes';
    openModal(els.addModal);
  });

  // Date navigation
  els.datePrev.addEventListener('click', () => {
    currentDate = shiftDate(currentDate, -1);
    renderAll();
  });

  els.dateNext.addEventListener('click', () => {
    if (currentDate === getTodayString()) return;
    currentDate = shiftDate(currentDate, 1);
    renderAll();
  });

  els.dateLabel.addEventListener('click', () => {
    currentDate = getTodayString();
    renderAll();
    showToast('📅 Jumped to today');
  });

  // Close modals on overlay click
  [els.settingsModal, els.addModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal(modal);
        if (modal === els.addModal) resetAddForm();
      }
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal(els.settingsModal);
      closeModal(els.addModal);
      resetAddForm();
    }
    // Enter key in add modal saves
    if (e.key === 'Enter' && els.addModal.classList.contains('active')) {
      e.preventDefault();
      els.saveEntry.click();
    }
  });

  // ─── Initialize ─────────────────────────────────
  function init() {
    injectRingGradient();
    renderAll();
  }

  // Start app
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
