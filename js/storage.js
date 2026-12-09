(function (global) {
  'use strict';

  const STORAGE_KEY = 'glacier_catoptric_save_v1';

  const DEFAULT_DATA = {
    unlockedLevel: 1,
    soundEnabled: true,
    bestScores: {},
    bestRatings: {},
    completedLevels: {}
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_DATA));
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
        soundEnabled: parsed.soundEnabled !== false,
        bestScores: parsed.bestScores || {},
        bestRatings: parsed.bestRatings || {},
        completedLevels: parsed.completedLevels || {}
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore storage quota / private mode failures gracefully
    }
  }

  function recordLevelResult(levelNum, score, rating) {
    const data = load();
    data.completedLevels[levelNum] = true;
    if (levelNum >= data.unlockedLevel && levelNum < 5) {
      data.unlockedLevel = levelNum + 1;
    }
    const prevScore = Number(data.bestScores[levelNum] || 0);
    if (score >= prevScore) {
      data.bestScores[levelNum] = score;
      data.bestRatings[levelNum] = rating;
    }
    save(data);
    return data;
  }

  function setSoundEnabled(enabled) {
    const data = load();
    data.soundEnabled = !!enabled;
    save(data);
    return data;
  }

  function getTotalBestScore() {
    const data = load();
    let total = 0;
    for (let i = 1; i <= 5; i++) {
      total += Number(data.bestScores[i] || 0);
    }
    return total;
  }

  function getClearedCount() {
    const data = load();
    let count = 0;
    for (let i = 1; i <= 5; i++) {
      if (data.completedLevels[i]) count++;
    }
    return count;
  }

  global.GC = global.GC || {};
  global.GC.Storage = {
    load,
    save,
    recordLevelResult,
    setSoundEnabled,
    getTotalBestScore,
    getClearedCount
  };
})(window);
