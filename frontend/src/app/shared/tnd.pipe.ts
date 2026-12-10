import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../core/services/language.service';

const FORMATS: Record<string, Intl.NumberFormat> = {};
const fmt = (lang: string) =>
  (FORMATS[lang] ??= new Intl.NumberFormat(lang === 'ar' ? 'ar-TN-u-nu-latn' : lang === 'en' ? 'en-GB' : 'fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }));

/** Montant en dinars avec 3 décimales (millimes) : 1 890,000 DT. */
@Pipe({ name: 'tnd', standalone: true, pure: false })
export class TndPipe implements PipeTransform {
  private lang = inject(LanguageService);
  transform(v: number | null | undefined, sign = false): string {
    if (v == null || !Number.isFinite(v)) return '—';
    const s = fmt(this.lang.current()).format(v);
    return `${sign && v > 0 ? '+' : ''}${s} ${this.lang.current() === 'ar' ? 'د.ت' : 'DT'}`;
  }
}
