import { ref, watchEffect } from 'vue'
import type { Locale, MessageKey } from './messages'
import { messages } from './messages'

function preferredLocale(): Locale {
  for (const language of navigator.languages) {
    const primary = language.toLowerCase().split('-')[0]
    if (primary === 'pt') return 'pt-BR'
    if (primary === 'en') return 'en'
  }
  return 'pt-BR'
}

const LOCALE_KEY = 'flowcraft.locale'

function initialLocale(): Locale {
  try {
    const value = window.localStorage.getItem(LOCALE_KEY)
    if (value === 'pt-BR' || value === 'en') return value
  } catch {
    // Keep browser language detection available when storage is denied.
  }
  return preferredLocale()
}

const locale = ref<Locale>(initialLocale())
export const t = (key: MessageKey) => messages[locale.value][key]

export function useLocale() {
  watchEffect(() => { document.documentElement.lang = locale.value })
  const localeNotSaved = ref(false)
  function toggleLocale() {
    locale.value = locale.value === 'en' ? 'pt-BR' : 'en'
    try {
      window.localStorage.setItem(LOCALE_KEY, locale.value)
      localeNotSaved.value = false
    } catch {
      localeNotSaved.value = true
    }
  }
  return { locale, toggleLocale, localeNotSaved, t }
}
