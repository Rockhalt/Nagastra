import * as Speech from 'expo-speech';
import { Language } from '../types';

const LANG_TO_LOCALE: Record<Language, string> = {
  en: 'en-IN',
  mr: 'mr-IN',
  hi: 'hi-IN',
};

let activeSequenceToken = 0;

export const stopSpeaking = (): void => {
  activeSequenceToken += 1;
  Speech.stop().catch(() => {});
};

export const speakSingle = (
  text: string,
  lang: Language,
  onDone?: () => void,
  onError?: () => void
): void => {
  activeSequenceToken += 1;
  const token = activeSequenceToken;
  Speech.stop()
    .catch(() => {})
    .finally(() => {
      if (token !== activeSequenceToken) return;
      Speech.speak(text, {
        language: LANG_TO_LOCALE[lang],
        rate: 0.92,
        pitch: 1.0,
        onDone: () => {
          if (token === activeSequenceToken) onDone?.();
        },
        onStopped: () => {
          if (token === activeSequenceToken) onDone?.();
        },
        onError: () => {
          if (token === activeSequenceToken) onError?.();
        },
      });
    });
};

export interface SpeechQueueItem {
  id: string;
  text: string;
}

/**
 * Reads an ordered list of offline first-aid items aloud one by one,
 * calling `onItemStart(id)` so the UI highlights the currently spoken card.
 */
export const speakSequence = (
  items: SpeechQueueItem[],
  lang: Language,
  onItemStart: (id: string) => void,
  onComplete: () => void
): void => {
  activeSequenceToken += 1;
  const token = activeSequenceToken;

  const playIndex = (idx: number) => {
    if (token !== activeSequenceToken) return;
    if (idx >= items.length) {
      onComplete();
      return;
    }
    const item = items[idx];
    onItemStart(item.id);
    Speech.speak(item.text, {
      language: LANG_TO_LOCALE[lang],
      rate: 0.92,
      pitch: 1.0,
      onDone: () => playIndex(idx + 1),
      onError: () => playIndex(idx + 1),
      onStopped: () => {
        if (token === activeSequenceToken) onComplete();
      },
    });
  };

  Speech.stop()
    .catch(() => {})
    .finally(() => playIndex(0));
};
