import type { PYQ } from "../types/api";

/**
 * SYNTHETIC records for exercising the verified-PYQ rendering path (tests and the optional
 * "pyq_preview" / "missing_key" mock scenarios). They are NOT real exam questions. Year 2099
 * and the exam name make that obvious to anyone looking at the screen.
 */
export function syntheticVerifiedPyqs(articleId: string): PYQ[] {
  const source = {
    id: `${articleId}_syn_src`,
    kind: "illustrative",
    title: "Synthetic record for layout preview only",
    page: 1,
    url: null,
  };
  return [
    {
      id: `${articleId}_syn_pyq_1`,
      verified: true,
      year: 2099,
      exam: "Synthetic sample (not a real exam)",
      paper: "Sample paper",
      question_no: 1,
      original_language: "en",
      original_text: "Synthetic layout sample: which body decides the policy rate?\n(Not a real exam question.)",
      options: ["Option one", "Option two", "Option three", "Option four"],
      official_key: "b",
      key_source: { ...source, id: `${articleId}_syn_key_src`, title: "Synthetic answer key (not official)" },
      match_reason: {
        en: "Synthetic match used to preview the verified layout.",
        hi: "सत्यापित लेआउट का पूर्वावलोकन करने के लिए कृत्रिम मेल।",
      },
      source,
      translation: null,
    },
    {
      id: `${articleId}_syn_pyq_2`,
      verified: true,
      year: 2099,
      exam: "Synthetic sample (not a real exam)",
      paper: "Sample paper",
      question_no: 2,
      original_language: "hi",
      original_text: "कृत्रिम नमूना: नीतिगत दर कौन तय करता है?\n(यह वास्तविक परीक्षा-प्रश्न नहीं है।)",
      options: ["विकल्प एक", "विकल्प दो", "विकल्प तीन", "विकल्प चार"],
      official_key: "c",
      key_source: { ...source, id: `${articleId}_syn_key_src2`, title: "Synthetic answer key (not official)" },
      match_reason: {
        en: "Synthetic Hindi-original record to preview language labels.",
        hi: "भाषा-लेबल देखने के लिए कृत्रिम हिंदी-मूल रिकॉर्ड।",
      },
      source,
      translation: {
        language: "en",
        text: "Synthetic sample (translation): who decides the policy rate?",
        options: ["Option one", "Option two", "Option three", "Option four"],
      },
    },
  ];
}
