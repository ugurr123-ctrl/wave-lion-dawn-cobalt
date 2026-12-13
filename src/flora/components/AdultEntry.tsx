import React, { useState } from 'react';
import { getLanguage, setLanguage, translateDisplay, useLanguage } from '../i18n';
import { confirmAdultAccess } from '../ageAccess';

export function AdultEntry() {
  const language = useLanguage();
  const [checked, setChecked] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // Using the hook's SSR-safe language keeps initial server markup and hydration aligned.
  const say = (text: string) => language === 'en' && getLanguage() === 'en' ? translateDisplay(text) : text;

  return (
    <main className="grid min-h-[100svh] place-items-center bg-[#fff8f8] px-5 py-8 text-[#301c25]">
      <section aria-labelledby="adult-entry-title" className="w-full max-w-sm rounded-[2rem] border border-pink-100 bg-white p-6 shadow-[0_12px_40px_#71345114] sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <span className="text-lg font-extrabold tracking-tight text-[#8b365b]">Floria</span>
          <select aria-label={say('Dil / Language')} value={language}
            onChange={event => setLanguage(event.target.value === 'tr' ? 'tr' : 'en')}
            className="min-h-11 rounded-xl border border-pink-200 bg-white px-3 text-sm">
            <option value="tr">Türkçe</option>
            <option value="en">English</option>
          </select>
        </div>
        <span aria-hidden="true" className="inline-flex rounded-full bg-[#fbe9f0] px-3 py-1 text-sm font-bold text-[#8b365b]">18+</span>
        <h1 id="adult-entry-title" className="mt-3 text-2xl font-extrabold">{say('Yaş beyanı')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#674654]">{say('Floria’yı kullanmak için 18 yaşında veya daha büyük olman gerekir.')}</p>
        <form className="mt-6" onSubmit={event => {
          event.preventDefault();
          if (checked) setSaveError(!confirmAdultAccess(checked));
        }}>
          <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-pink-200 px-4 py-3 text-sm font-semibold">
            <input type="checkbox" checked={checked} onChange={event => setChecked(event.currentTarget.checked)}
              className="size-5 shrink-0 accent-[#8b365b]" />
            {say('18 yaşında veya daha büyük olduğumu beyan ediyorum.')}
          </label>
          <p className="mt-3 text-xs leading-relaxed text-[#674654]">{say('Doğum tarihi veya kimlik istemiyoruz. Beyanın yalnızca bu cihazda saklanır.')}</p>
          {saveError && <p role="alert" className="mt-2 text-sm font-semibold text-[#8b365b]">{say('Beyan kaydedilemedi. Cihaz depolamasını kontrol edip tekrar dene.')}</p>}
          <button type="submit" disabled={!checked}
            className="mt-5 min-h-12 w-full rounded-2xl bg-[#8b365b] px-4 font-bold text-white disabled:cursor-not-allowed disabled:bg-[#f4e5eb] disabled:text-[#674654]">
            {say('Devam et')}
          </button>
        </form>
      </section>
    </main>
  );
}
