import type { Metadata } from "next";
import { Constants } from "@/Constants";
import { en, type NativePayContent } from "./en";
import { mk } from "./mk";
import { sq } from "./sq";

export type { NativePayContent };

export const LANGS = ["en", "mk", "sq"] as const;
export type Lang = (typeof LANGS)[number];

export const CONTENT: Record<Lang, NativePayContent> = { en, mk, sq };

const BASE = Constants.PAGES.PAYMENT_AUTOMATION;
export const langPath = (lang: Lang) => (lang === "en" ? BASE : `${BASE}/${lang}`);

const OG_LOCALE: Record<Lang, string> = { en: "en_US", mk: "mk_MK", sq: "sq_MK" };

export function nativePayMetadata(lang: Lang): Metadata {
  const { title, description } = CONTENT[lang];
  const images = ["/nativeai.cloud-og.png"];
  return {
    title,
    description,
    alternates: {
      canonical: langPath(lang),
      languages: { en: langPath("en"), mk: langPath("mk"), sq: langPath("sq"), "x-default": langPath("en") },
    },
    openGraph: { title, description, url: langPath(lang), siteName: "NativeCloud", type: "website", locale: OG_LOCALE[lang], images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/* Grouping is done by hand because server and browser can disagree on the
   separators for mk/sq, which would cause a hydration mismatch. */
const SEPARATOR: Record<Lang, string> = { en: ",", mk: ".", sq: "\u00a0" };
export const formatNumber = (value: number, lang: Lang) =>
  String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, SEPARATOR[lang]);
export const formatMoney = (value: number, lang: Lang) => `${formatNumber(value, lang)}\u00a0${CONTENT[lang].currency}`;
