// _checkLang.js
// 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const translationCache = new Map();

export async function tr(baseText) {
  const m = global.currentMessageContext;
  const targetLang = m?.sender ? global.db?.data?.users[m.sender]?.language || global.lang : global.lang;
  if (targetLang === 'es') return baseText;

  const cacheKey = `${baseText}:${targetLang}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const translatedText = await translateText(baseText, targetLang);
  translationCache.set(cacheKey, translatedText);

  if (translationCache.size > 1000) {
    const firstKey = translationCache.keys().next().value;
    translationCache.delete(firstKey);
  }

  return translatedText;
}

export async function translateText(text, targetLang) {
  if (typeof text !== 'string' || !text.trim()) return text;

  try {
    const textRegex = /[\p{L}\p{N}][\p{L}\p{N}\s]+/gu;
    const translatableParts = [...text.matchAll(textRegex)].map(match => match[0].trim()).filter(Boolean);

    if (translatableParts.length === 0) return text;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const res = await fetch("https://tr.skyultraplus.com/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        q: translatableParts.join("\n"),
        source: "auto",
        target: targetLang
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const contentType = res.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) return text;

    const data = await res.json();
    const translated = data.translatedText?.split("\n") || translatableParts;

    let index = 0;
    const translatedText = text.replace(textRegex, () => {
      return translated[index++] || '';
    });

    return translatedText;
  } catch (err) {
    return text;
  }
}