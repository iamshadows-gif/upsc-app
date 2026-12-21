/**
 * Demo fixture pack. Everything here is ILLUSTRATIVE: article summaries, dates, pages and
 * "NCERT" excerpts are written for the demo and are not taken from a real newspaper or textbook.
 * Static facts (e.g. MPC composition) are general knowledge and should still be verified by
 * the real pipeline. Correct answers live in answerKey.ts, never in these payloads.
 */
import type {
  Article,
  Card,
  Edition,
  LocalizedText,
  MainsPrompt,
  McqQuestion,
  PracticeSet,
  Relevance,
  Source,
} from "../types/api";

const t = (en: string, hi: string): LocalizedText => ({ en, hi });

export const SAMPLE_PDF_URL = `${import.meta.env.BASE_URL}samples/demo-edition.pdf`;

export const EDITION_EN_ID = "ed_demo_en";
export const EDITION_HI_ID = "ed_demo_hi";

export const EDITIONS: Edition[] = [
  { id: EDITION_EN_ID, publication: "Demo English Daily (illustrative)", date: "2026-01-16", language: "en", article_count: 4 },
  { id: EDITION_HI_ID, publication: "Demo Hindi Daily (illustrative)", date: "2026-01-15", language: "hi", article_count: 4 },
];

interface McqDef {
  stem: LocalizedText;
  options: LocalizedText[];
  correct: number;
  explanation: LocalizedText;
}

interface MainsDef {
  prompt: LocalizedText;
  word_limit: number;
  points: LocalizedText[];
}

interface TopicDef {
  slug: string;
  subject: string;
  gs: string[];
  relevance: Relevance;
  topic: LocalizedText;
  titles: { en: LocalizedText; hi: LocalizedText };
  reason: LocalizedText;
  pages: { en: number; hi: number };
  why: LocalizedText;
  facts: LocalizedText[];
  concepts: LocalizedText[];
  syllabus: LocalizedText[];
  prelims: LocalizedText[];
  mains: LocalizedText[];
  ncert: { chapter: string; class_no: number } | null;
  cards: { front: LocalizedText; back: LocalizedText }[];
  mcqs: McqDef[];
  mainsPrompts: MainsDef[];
  /** Unverified PYQ candidate (hidden by the UI; exercised by the exclusion path) */
  unverifiedCandidate: boolean;
}

const TOPICS: TopicDef[] = [
  {
    slug: "repo",
    subject: "Economy",
    gs: ["GS3"],
    relevance: "high",
    topic: t("Monetary policy", "मौद्रिक नीति"),
    titles: {
      en: t("How the repo rate affects borrowing", "रेपो दर का कर्ज़ पर असर"),
      hi: t(
        "Why a steady repo rate still matters for loan EMIs",
        "रेपो दर स्थिर रहने के बावजूद कर्ज़ की किस्तों (ईएमआई) पर उसका असर: मौद्रिक नीति समिति के फ़ैसले का विस्तृत विश्लेषण",
      ),
    },
    reason: t(
      "Core topic for Prelims and Mains: how policy rates reach loan costs and inflation.",
      "प्रारंभिक और मुख्य परीक्षा का मूल विषय: नीतिगत दरें कर्ज़ की लागत और महँगाई तक कैसे पहुँचती हैं।",
    ),
    pages: { en: 6, hi: 3 },
    why: t(
      "Illustrative summary written for this demo: a policy committee keeps the repo rate unchanged, and the article explains how rate decisions reach home and business loans. It is not text from a real newspaper.",
      "इस डेमो के लिए लिखा गया उदाहरण-सार: एक नीति समिति रेपो दर को अपरिवर्तित रखती है और लेख बताता है कि दरों के फ़ैसले गृह और व्यावसायिक कर्ज़ तक कैसे पहुँचते हैं। यह किसी वास्तविक समाचार-पत्र का पाठ नहीं है।",
    ),
    facts: [
      t(
        "The repo rate is the rate at which the RBI lends short-term funds to banks against government securities.",
        "रेपो दर वह दर है जिस पर आरबीआई सरकारी प्रतिभूतियों के बदले बैंकों को अल्पकालिक धन उधार देता है।",
      ),
      t(
        "The Monetary Policy Committee (MPC) has six members: three from the RBI and three external members appointed by the Central Government.",
        "मौद्रिक नीति समिति (MPC) में छह सदस्य होते हैं: तीन आरबीआई से और तीन बाहरी सदस्य, जिन्हें केंद्र सरकार नियुक्त करती है।",
      ),
      t(
        "The inflation target is 4% (CPI) with a tolerance band of 2% to 6%.",
        "महँगाई का लक्ष्य 4% (उपभोक्ता मूल्य सूचकांक) है, जिसमें 2% से 6% की सहनीय सीमा है।",
      ),
      t(
        "Banks link new floating-rate retail loans to an external benchmark, commonly the repo rate, so policy changes pass through faster.",
        "बैंक नए अस्थिर-दर खुदरा ऋणों को बाहरी बेंचमार्क से जोड़ते हैं, जो प्रायः रेपो दर होती है; इससे नीतिगत बदलाव तेज़ी से पहुँचते हैं।",
      ),
    ],
    concepts: [
      t(
        "Monetary policy transmission: how a change in the policy rate influences deposit rates, lending rates, credit demand and inflation.",
        "मौद्रिक नीति संचरण: नीतिगत दर में बदलाव जमा दरों, ऋण दरों, कर्ज़ की माँग और महँगाई को कैसे प्रभावित करता है।",
      ),
      t(
        "Liquidity Adjustment Facility (LAF): the RBI window to inject or absorb short-term liquidity through repo and reverse operations.",
        "चलनिधि समायोजन सुविधा (LAF): रेपो और रिवर्स संचालन के ज़रिए अल्पकालिक चलनिधि डालने या सोखने की आरबीआई की व्यवस्था।",
      ),
      t(
        "Flexible inflation targeting: a statutory inflation goal with a tolerance band that guides the MPC.",
        "लचीला महँगाई लक्ष्यीकरण: सहनीय सीमा के साथ कानूनी महँगाई लक्ष्य, जो MPC का मार्गदर्शन करता है।",
      ),
    ],
    syllabus: [
      t("GS Paper 3: Indian economy — monetary policy and banking", "सामान्य अध्ययन पेपर 3: भारतीय अर्थव्यवस्था — मौद्रिक नीति और बैंकिंग"),
      t("GS Paper 3: Inflation and related issues", "सामान्य अध्ययन पेपर 3: महँगाई और संबंधित मुद्दे"),
    ],
    prelims: [
      t(
        "Know who sets the repo rate, the MPC composition and the CPI target band; expect statement-based questions.",
        "रेपो दर कौन तय करता है, MPC की संरचना और CPI लक्ष्य-सीमा याद रखें; कथन-आधारित प्रश्न संभव हैं।",
      ),
      t(
        "Differentiate repo, reverse repo, CRR and SLR: which one changes liquidity and which changes the price of money.",
        "रेपो, रिवर्स रेपो, CRR और SLR में अंतर समझें: कौन चलनिधि बदलता है और कौन धन की कीमत।",
      ),
    ],
    mains: [
      t(
        "Analyse the limits of monetary policy transmission when banks' deposit costs and credit demand do not move with the policy rate.",
        "विश्लेषण करें कि जब बैंकों की जमा-लागत और कर्ज़ की माँग नीतिगत दर के साथ नहीं बदलती, तब मौद्रिक नीति संचरण की सीमाएँ क्या हैं।",
      ),
      t(
        "Discuss how inflation targeting balances price stability and growth.",
        "चर्चा करें कि महँगाई लक्ष्यीकरण मूल्य स्थिरता और संवृद्धि के बीच संतुलन कैसे बनाता है।",
      ),
    ],
    ncert: { chapter: "Money and Banking (illustrative)", class_no: 12 },
    cards: [
      {
        front: t("What is the repo rate?", "रेपो दर क्या है?"),
        back: t(
          "The rate at which the RBI lends short-term funds to banks against government securities.",
          "वह दर जिस पर आरबीआई सरकारी प्रतिभूतियों के बदले बैंकों को अल्पकालिक धन उधार देता है।",
        ),
      },
      {
        front: t("How many members does the MPC have, and who appoints the external ones?", "MPC में कितने सदस्य होते हैं और बाहरी सदस्यों को कौन नियुक्त करता है?"),
        back: t("Six members; the three external members are appointed by the Central Government.", "छह सदस्य; तीन बाहरी सदस्यों को केंद्र सरकार नियुक्त करती है।"),
      },
      {
        front: t("State India's CPI inflation target and band.", "भारत का CPI महँगाई लक्ष्य और सीमा बताइए।"),
        back: t("4% with a tolerance band of 2% to 6%.", "4%, जिसमें 2% से 6% की सहनीय सीमा है।"),
      },
    ],
    mcqs: [
      {
        stem: t("Which body decides the policy repo rate in India?", "भारत में नीतिगत रेपो दर कौन-सी संस्था तय करती है?"),
        options: [
          t("Monetary Policy Committee", "मौद्रिक नीति समिति"),
          t("Finance Commission", "वित्त आयोग"),
          t("SEBI board", "सेबी बोर्ड"),
          t("NITI Aayog", "नीति आयोग"),
        ],
        correct: 0,
        explanation: t(
          "The MPC, constituted under the RBI Act, 1934, determines the policy rate needed to meet the inflation target.",
          "आरबीआई अधिनियम, 1934 के तहत गठित MPC महँगाई लक्ष्य को पाने के लिए आवश्यक नीतिगत दर तय करती है।",
        ),
      },
      {
        stem: t(
          "Other things equal, a cut in the repo rate most directly:",
          "अन्य बातें समान रहने पर, रेपो दर में कटौती सबसे सीधे तौर पर:",
        ),
        options: [
          t("raises the cash reserve ratio", "नकद आरक्षित अनुपात बढ़ाती है"),
          t("fixes the interest on all fixed deposits", "सभी सावधि जमाओं का ब्याज तय करती है"),
          t("lowers the cost at which banks borrow short-term funds from the RBI", "आरबीआई से बैंकों के अल्पकालिक उधार की लागत घटाती है"),
          t("abolishes the inflation target", "महँगाई लक्ष्य समाप्त कर देती है"),
        ],
        correct: 2,
        explanation: t(
          "The repo rate is the price of the RBI's short-term lending to banks; a cut lowers it, which can feed into lending rates.",
          "रेपो दर बैंकों को आरबीआई के अल्पकालिक ऋण की कीमत है; कटौती इसे घटाती है, जिसका असर ऋण दरों तक पहुँच सकता है।",
        ),
      },
      {
        stem: t(
          "India's flexible inflation targeting framework specifies a CPI target of:",
          "भारत के लचीले महँगाई लक्ष्यीकरण ढाँचे में CPI लक्ष्य है:",
        ),
        options: [
          t("2% with a band of 1% to 3%", "2%, सीमा 1% से 3%"),
          t("4% with a band of 2% to 6%", "4%, सीमा 2% से 6%"),
          t("6% with a band of 4% to 8%", "6%, सीमा 4% से 8%"),
          t("5% with no band", "5%, कोई सीमा नहीं"),
        ],
        correct: 1,
        explanation: t(
          "The target is 4% with a tolerance band of ±2 percentage points.",
          "लक्ष्य 4% है और सहनीय सीमा ±2 प्रतिशत अंक है।",
        ),
      },
      {
        stem: t(
          "The external members of the Monetary Policy Committee are appointed by:",
          "मौद्रिक नीति समिति के बाहरी सदस्यों की नियुक्ति कौन करता है?",
        ),
        options: [
          t("Parliament", "संसद"),
          t("The RBI Governor", "आरबीआई गवर्नर"),
          t("The Finance Commission", "वित्त आयोग"),
          t("The Central Government", "केंद्र सरकार"),
        ],
        correct: 3,
        explanation: t(
          "Three external members are appointed by the Central Government; the other three are from the RBI.",
          "तीन बाहरी सदस्य केंद्र सरकार नियुक्त करती है; शेष तीन आरबीआई से होते हैं।",
        ),
      },
      {
        stem: t(
          "Which statement about external benchmark-linked lending is correct?",
          "बाहरी बेंचमार्क से जुड़े ऋण के बारे में कौन-सा कथन सही है?",
        ),
        options: [
          t("It makes floating-rate loans insensitive to policy rate changes", "यह अस्थिर-दर ऋणों को नीतिगत दर परिवर्तन से अप्रभावित बनाता है"),
          t("It lets floating retail loan rates move with a benchmark such as the repo rate", "यह अस्थिर खुदरा ऋण दरों को रेपो जैसे बेंचमार्क के साथ चलने देता है"),
          t("It applies only to fixed-rate loans", "यह केवल स्थिर-दर ऋणों पर लागू होता है"),
          t("It is set separately by each borrower", "इसे हर उधारकर्ता अलग से तय करता है"),
        ],
        correct: 1,
        explanation: t(
          "Linking floating loans to an external benchmark speeds up transmission of policy rate changes.",
          "अस्थिर ऋणों को बाहरी बेंचमार्क से जोड़ने पर नीतिगत दर में बदलाव का असर तेज़ी से पहुँचता है।",
        ),
      },
    ],
    mainsPrompts: [
      {
        prompt: t(
          "Examine how changes in the policy repo rate are transmitted to borrowers. Why can transmission be slow or incomplete?",
          "नीतिगत रेपो दर में बदलाव उधारकर्ताओं तक कैसे पहुँचते हैं, इसकी जाँच कीजिए। संचरण धीमा या अधूरा क्यों हो सकता है?",
        ),
        word_limit: 150,
        points: [
          t("Channel: repo rate → bank funding cost → lending and deposit rates.", "माध्यम: रेपो दर → बैंक की निधि लागत → ऋण और जमा दरें।"),
          t("External benchmark linkage speeds up floating-rate pass-through.", "बाहरी बेंचमार्क से जुड़ाव अस्थिर-दर ऋणों में असर तेज़ करता है।"),
          t("Frictions: fixed deposit rates, weak credit demand, liquidity conditions.", "बाधाएँ: सावधि जमा दरें, कमज़ोर कर्ज़ माँग, चलनिधि की स्थिति।"),
          t("Conclude with reforms that improve pass-through.", "संचरण सुधारने वाले उपायों के साथ निष्कर्ष दें।"),
        ],
      },
      {
        prompt: t(
          "Discuss the strengths and limits of flexible inflation targeting in India.",
          "भारत में लचीले महँगाई लक्ष्यीकरण की शक्तियों और सीमाओं पर चर्चा कीजिए।",
        ),
        word_limit: 250,
        points: [
          t("Strengths: transparency, accountability, anchored expectations.", "शक्तियाँ: पारदर्शिता, जवाबदेही, स्थिर अपेक्षाएँ।"),
          t("Limits: supply-side food and fuel shocks outside policy reach.", "सीमाएँ: खाद्य और ईंधन की आपूर्ति-पक्ष झटके नीति की पहुँच से बाहर।"),
          t("Trade-off with growth and financial stability.", "संवृद्धि और वित्तीय स्थिरता के साथ संतुलन की चुनौती।"),
        ],
      },
    ],
    unverifiedCandidate: true,
  },
  {
    slug: "biodiversity",
    subject: "Environment",
    gs: ["GS3"],
    relevance: "high",
    topic: t("Biodiversity conservation", "जैव विविधता संरक्षण"),
    titles: {
      en: t("Biodiversity targets and the role of local communities", "जैव विविधता के लक्ष्य और स्थानीय समुदायों की भूमिका"),
      hi: t(
        "Wetlands, forests and community reserves: what the new biodiversity targets ask of India",
        "आर्द्रभूमि, वन और सामुदायिक रिज़र्व: जैव विविधता के नए वैश्विक लक्ष्य भारत से क्या अपेक्षा रखते हैं, इस पर एक विस्तृत और बहुआयामी विश्लेषण",
      ),
    },
    reason: t(
      "Recurring environment theme: global targets, domestic law and community institutions.",
      "पर्यावरण का बार-बार आने वाला विषय: वैश्विक लक्ष्य, घरेलू कानून और सामुदायिक संस्थाएँ।",
    ),
    pages: { en: 9, hi: 7 },
    why: t(
      "Illustrative summary written for this demo: the article links global biodiversity targets with local conservation institutions. It is not text from a real newspaper.",
      "इस डेमो के लिए लिखा गया उदाहरण-सार: लेख वैश्विक जैव विविधता लक्ष्यों को स्थानीय संरक्षण संस्थाओं से जोड़ता है। यह किसी वास्तविक समाचार-पत्र का पाठ नहीं है।",
    ),
    facts: [
      t("The Convention on Biological Diversity was opened for signature at the 1992 Earth Summit in Rio.", "जैव विविधता पर कन्वेंशन 1992 के रियो पृथ्वी शिखर सम्मेलन में हस्ताक्षर के लिए खोला गया था।"),
      t("The Kunming-Montreal Global Biodiversity Framework (2022) includes the '30 by 30' goal to protect 30% of land and sea by 2030.", "कुनमिंग-मॉन्ट्रियल वैश्विक जैव विविधता ढाँचे (2022) में '30 बाय 30' लक्ष्य है: 2030 तक 30% भूमि और समुद्र का संरक्षण।"),
      t("The Biological Diversity Act, 2002 sets up the National Biodiversity Authority, State Biodiversity Boards and Biodiversity Management Committees.", "जैव विविधता अधिनियम, 2002 राष्ट्रीय जैव विविधता प्राधिकरण, राज्य जैव विविधता बोर्ड और जैव विविधता प्रबंधन समितियाँ स्थापित करता है।"),
    ],
    concepts: [
      t("In-situ conservation protects species in their natural habitat; ex-situ conservation does so outside it.", "स्व-स्थाने संरक्षण प्रजातियों को उनके प्राकृतिक आवास में बचाता है; बाह्य-स्थाने संरक्षण उसके बाहर।"),
      t("Biodiversity Management Committees keep People's Biodiversity Registers at local-body level.", "जैव विविधता प्रबंधन समितियाँ स्थानीय निकाय स्तर पर लोक जैव विविधता रजिस्टर रखती हैं।"),
      t("Access and benefit sharing: fair sharing of benefits from genetic resources (Nagoya Protocol).", "पहुँच और लाभ साझेदारी: आनुवंशिक संसाधनों के लाभों का न्यायसंगत बँटवारा (नागोया प्रोटोकॉल)।"),
    ],
    syllabus: [t("GS Paper 3: Environment — conservation and biodiversity", "सामान्य अध्ययन पेपर 3: पर्यावरण — संरक्षण और जैव विविधता")],
    prelims: [
      t("Match conventions with their themes (CBD, Ramsar, CITES) and know the 30 by 30 goal.", "कन्वेंशनों को उनके विषयों से मिलाएँ (CBD, रामसर, CITES) और 30 बाय 30 लक्ष्य जानें।"),
    ],
    mains: [
      t("Why is community participation central to biodiversity conservation? Give institutional examples.", "जैव विविधता संरक्षण में सामुदायिक भागीदारी केंद्रीय क्यों है? संस्थागत उदाहरण दीजिए।"),
    ],
    ncert: { chapter: "Biodiversity and Conservation (illustrative)", class_no: 12 },
    cards: [
      {
        front: t("What does '30 by 30' mean?", "'30 बाय 30' का क्या अर्थ है?"),
        back: t("Protecting 30% of land and sea areas by 2030.", "2030 तक 30% भूमि और समुद्री क्षेत्रों का संरक्षण।"),
      },
      {
        front: t("Which Act created Biodiversity Management Committees?", "जैव विविधता प्रबंधन समितियाँ किस अधिनियम से बनीं?"),
        back: t("The Biological Diversity Act, 2002.", "जैव विविधता अधिनियम, 2002।"),
      },
    ],
    mcqs: [
      {
        stem: t("The National Biodiversity Authority was established under which Act?", "राष्ट्रीय जैव विविधता प्राधिकरण किस अधिनियम के तहत स्थापित हुआ?"),
        options: [
          t("Wildlife (Protection) Act, 1972", "वन्यजीव (संरक्षण) अधिनियम, 1972"),
          t("Biological Diversity Act, 2002", "जैव विविधता अधिनियम, 2002"),
          t("Environment (Protection) Act, 1986", "पर्यावरण (संरक्षण) अधिनियम, 1986"),
          t("Forest Rights Act, 2006", "वन अधिकार अधिनियम, 2006"),
        ],
        correct: 1,
        explanation: t("The Biological Diversity Act, 2002 created the NBA, SBBs and BMCs.", "जैव विविधता अधिनियम, 2002 ने NBA, SBB और BMC बनाए।"),
      },
      {
        stem: t("Conservation of species in their natural habitat is called:", "प्रजातियों का उनके प्राकृतिक आवास में संरक्षण कहलाता है:"),
        options: [
          t("In-situ conservation", "स्व-स्थाने संरक्षण"),
          t("Ex-situ conservation", "बाह्य-स्थाने संरक्षण"),
          t("Bioprospecting", "जैव-अन्वेषण"),
          t("Biopiracy", "जैव-चोरी"),
        ],
        correct: 0,
        explanation: t("In-situ means 'on site': national parks and sanctuaries are examples.", "स्व-स्थाने का अर्थ 'उसी स्थान पर': राष्ट्रीय उद्यान और अभयारण्य उदाहरण हैं।"),
      },
    ],
    mainsPrompts: [
      {
        prompt: t(
          "Why is community participation important for biodiversity conservation? Illustrate with institutional mechanisms in India.",
          "जैव विविधता संरक्षण के लिए सामुदायिक भागीदारी क्यों महत्त्वपूर्ण है? भारत की संस्थागत व्यवस्थाओं से स्पष्ट कीजिए।",
        ),
        word_limit: 150,
        points: [
          t("Local knowledge and stewardship of commons.", "स्थानीय ज्ञान और साझा संसाधनों की देखरेख।"),
          t("BMCs and People's Biodiversity Registers.", "BMC और लोक जैव विविधता रजिस्टर।"),
          t("Benefit sharing improves incentives.", "लाभ साझेदारी से प्रोत्साहन बढ़ता है।"),
        ],
      },
    ],
    unverifiedCandidate: false,
  },
  {
    slug: "committees",
    subject: "Polity",
    gs: ["GS2"],
    relevance: "medium",
    topic: t("Parliamentary committees", "संसदीय समितियाँ"),
    titles: {
      en: t("How parliamentary committees scrutinise legislation", "संसदीय समितियाँ विधेयकों की जाँच कैसे करती हैं"),
      hi: t("Standing committees and Bill scrutiny", "स्थायी समितियाँ और विधेयकों की जाँच"),
    },
    reason: t(
      "Polity staple: committee types, composition and their role in oversight.",
      "राजव्यवस्था का मुख्य विषय: समितियों के प्रकार, संरचना और निगरानी में भूमिका।",
    ),
    pages: { en: 4, hi: 5 },
    why: t(
      "Illustrative summary written for this demo: the article discusses referring Bills to committees for closer scrutiny. It is not text from a real newspaper.",
      "इस डेमो के लिए लिखा गया उदाहरण-सार: लेख में विधेयकों को गहन जाँच के लिए समितियों को भेजने पर चर्चा है। यह किसी वास्तविक समाचार-पत्र का पाठ नहीं है।",
    ),
    facts: [
      t("Departmentally Related Standing Committees were set up in 1993; each has 31 members (21 from Lok Sabha, 10 from Rajya Sabha).", "विभाग-संबद्ध स्थायी समितियाँ 1993 में बनीं; प्रत्येक में 31 सदस्य होते हैं (21 लोकसभा, 10 राज्यसभा)।"),
      t("The Public Accounts Committee has 22 members (15 Lok Sabha, 7 Rajya Sabha) and examines CAG audit reports.", "लोक लेखा समिति में 22 सदस्य (15 लोकसभा, 7 राज्यसभा) होते हैं और वह CAG की लेखा-परीक्षा रिपोर्टों की जाँच करती है।"),
    ],
    concepts: [
      t("Committees allow detailed, non-partisan examination that the House floor cannot offer.", "समितियाँ विस्तृत और दलगत राजनीति से परे जाँच करती हैं, जो सदन के भीतर संभव नहीं।"),
      t("Ad hoc committees are temporary; standing committees are permanent or periodically reconstituted.", "तदर्थ समितियाँ अस्थायी होती हैं; स्थायी समितियाँ स्थायी या समय-समय पर पुनर्गठित होती हैं।"),
    ],
    syllabus: [t("GS Paper 2: Parliament and State Legislatures — functioning and conduct of business", "सामान्य अध्ययन पेपर 2: संसद और राज्य विधानमंडल — कार्यप्रणाली और कार्य-संचालन")],
    prelims: [t("Know which committees have members from both Houses and which only from Lok Sabha.", "जानें कि किन समितियों में दोनों सदनों के सदस्य होते हैं और किनमें केवल लोकसभा के।")],
    mains: [t("Evaluate how committee scrutiny can improve the quality of legislation.", "मूल्यांकन करें कि समिति-जाँच कानून की गुणवत्ता कैसे सुधार सकती है।")],
    ncert: { chapter: "The Legislature (illustrative)", class_no: 11 },
    cards: [
      {
        front: t("Which committee examines CAG audit reports?", "CAG की लेखा-परीक्षा रिपोर्टों की जाँच कौन-सी समिति करती है?"),
        back: t("The Public Accounts Committee.", "लोक लेखा समिति।"),
      },
      {
        front: t("How many members does a DRSC have?", "एक विभाग-संबद्ध स्थायी समिति में कितने सदस्य होते हैं?"),
        back: t("31: 21 from Lok Sabha and 10 from Rajya Sabha.", "31: 21 लोकसभा और 10 राज्यसभा से।"),
      },
    ],
    mcqs: [
      {
        stem: t("Which committee examines the CAG's audit reports on government accounts?", "सरकारी लेखा पर CAG की रिपोर्टों की जाँच कौन-सी समिति करती है?"),
        options: [
          t("Estimates Committee", "प्राक्कलन समिति"),
          t("Committee on Petitions", "याचिका समिति"),
          t("Public Accounts Committee", "लोक लेखा समिति"),
          t("Rules Committee", "नियम समिति"),
        ],
        correct: 2,
        explanation: t("The PAC scrutinises audit reports and the appropriation accounts.", "PAC लेखा-परीक्षा रिपोर्टों और विनियोग लेखाओं की जाँच करती है।"),
      },
      {
        stem: t("Departmentally Related Standing Committees draw members from:", "विभाग-संबद्ध स्थायी समितियों में सदस्य किनसे लिए जाते हैं?"),
        options: [
          t("Lok Sabha only", "केवल लोकसभा"),
          t("Both Houses of Parliament", "संसद के दोनों सदन"),
          t("Rajya Sabha only", "केवल राज्यसभा"),
          t("State legislatures", "राज्य विधानमंडल"),
        ],
        correct: 1,
        explanation: t("Each DRSC has members from both Lok Sabha and Rajya Sabha.", "प्रत्येक DRSC में लोकसभा और राज्यसभा दोनों के सदस्य होते हैं।"),
      },
    ],
    mainsPrompts: [
      {
        prompt: t(
          "Evaluate the role of parliamentary committees in improving the quality of legislation.",
          "विधान की गुणवत्ता सुधारने में संसदीय समितियों की भूमिका का मूल्यांकन कीजिए।",
        ),
        word_limit: 250,
        points: [
          t("Detailed scrutiny and expert evidence.", "विस्तृत जाँच और विशेषज्ञ साक्ष्य।"),
          t("Cross-party deliberation outside the House floor.", "सदन के बाहर दलों के बीच विचार-विमर्श।"),
          t("Limits: recommendations are not binding; referral is not automatic.", "सीमाएँ: सिफ़ारिशें बाध्यकारी नहीं; भेजना स्वतः नहीं होता।"),
        ],
      },
    ],
    unverifiedCandidate: false,
  },
  {
    slug: "monsoon",
    subject: "Geography",
    gs: ["GS1"],
    relevance: "low",
    topic: t("Monsoon and agriculture", "मानसून और कृषि"),
    titles: {
      en: t("Monsoon onset and kharif sowing: a short note", "मानसून का आगमन और खरीफ़ की बुवाई: एक संक्षिप्त टिप्पणी"),
      hi: t("Kharif sowing follows the monsoon", "मानसून के साथ शुरू होती है खरीफ़ की बुवाई"),
    },
    reason: t("Background reading; low direct syllabus match today.", "पृष्ठभूमि पठन; आज प्रत्यक्ष पाठ्यक्रम-संबंध कम।"),
    pages: { en: 11, hi: 10 },
    why: t(
      "Illustrative short item written for this demo, kept sparse on purpose to show articles with fewer sections.",
      "इस डेमो के लिए लिखा गया संक्षिप्त उदाहरण, जिसे जान-बूझकर कम अनुभागों के साथ रखा गया है।",
    ),
    facts: [
      t("Kharif crops are sown with the onset of the south-west monsoon (June–July) and harvested in September–October.", "खरीफ़ फ़सलें दक्षिण-पश्चिम मानसून (जून–जुलाई) के आगमन पर बोई जाती हैं और सितंबर–अक्टूबर में कटती हैं।"),
    ],
    concepts: [],
    syllabus: [t("GS Paper 1: Geography — monsoon and cropping patterns", "सामान्य अध्ययन पेपर 1: भूगोल — मानसून और फ़सल पद्धति")],
    prelims: [t("Classify crops into kharif, rabi and zaid with examples.", "फ़सलों को उदाहरण सहित खरीफ़, रबी और जायद में वर्गीकृत करें।")],
    mains: [],
    ncert: null,
    cards: [
      {
        front: t("When are kharif crops sown?", "खरीफ़ फ़सलें कब बोई जाती हैं?"),
        back: t("At the onset of the south-west monsoon, around June–July.", "दक्षिण-पश्चिम मानसून के आगमन पर, लगभग जून–जुलाई में।"),
      },
    ],
    mcqs: [
      {
        stem: t("Kharif crops in India are generally sown at the onset of:", "भारत में खरीफ़ फ़सलें आम तौर पर किसके आगमन पर बोई जाती हैं?"),
        options: [
          t("winter rains", "शीतकालीन वर्षा"),
          t("the south-west monsoon", "दक्षिण-पश्चिम मानसून"),
          t("the retreating monsoon", "लौटते मानसून"),
          t("western disturbances", "पश्चिमी विक्षोभ"),
        ],
        correct: 1,
        explanation: t("Kharif sowing follows the south-west monsoon in June–July.", "खरीफ़ की बुवाई जून–जुलाई में दक्षिण-पश्चिम मानसून के बाद होती है।"),
      },
    ],
    mainsPrompts: [],
    unverifiedCandidate: false,
  },
];

export interface AnswerKeyEntry {
  correct_index: number;
  explanation: LocalizedText;
  sources: Source[];
}

type EditionKey = "en" | "hi";

const EDITION_IDS: Record<EditionKey, string> = { en: EDITION_EN_ID, hi: EDITION_HI_ID };
const PUBLICATION: Record<EditionKey, string> = {
  en: "Demo English Daily (illustrative)",
  hi: "Demo Hindi Daily (illustrative)",
};

export const ARTICLES: Record<string, Article> = {};
export const PRACTICE: Record<string, PracticeSet> = {};
/** MockClient-only: never part of a question payload. */
export const ANSWER_KEY: Record<string, AnswerKeyEntry> = {};
/** question id → owning article + subject (for progress aggregation) */
export const QUESTION_META: Record<string, { article_id: string; subject: string }> = {};
export const ARTICLE_ORDER: Record<string, string[]> = { [EDITION_EN_ID]: [], [EDITION_HI_ID]: [] };

function build(edition: EditionKey, def: TopicDef): void {
  const id = `art_${edition}_${def.slug}`;
  const page = def.pages[edition];
  const newsSource: Source = {
    id: `${id}_news`,
    kind: "newspaper_page",
    title: `${PUBLICATION[edition]}, page ${page} (sample PDF, illustrative)`,
    page,
    url: SAMPLE_PDF_URL,
  };
  const refSource: Source = {
    id: `${id}_ref`,
    kind: "illustrative",
    title: "Illustrative static reference (no link available)",
    page: 1,
    url: null,
  };
  const cards: Card[] = def.cards.map((c, i) => ({
    id: `card_${edition}_${def.slug}_${i + 1}`,
    article_id: id,
    front: c.front,
    back: c.back,
    due_at: "2020-01-01T00:00:00Z",
  }));
  const article: Article = {
    id,
    edition_id: EDITION_IDS[edition],
    title: def.titles[edition],
    subject: def.subject,
    gs_papers: def.gs,
    topic: def.topic,
    relevance: def.relevance,
    reason: def.reason,
    source: newsSource,
    why_in_news: def.why,
    facts: def.facts,
    static_concepts: def.concepts,
    syllabus: def.syllabus,
    prelims: def.prelims,
    mains: def.mains,
    ncert: def.ncert
      ? [
          {
            book: "Illustrative placeholder, not an NCERT text",
            class_no: def.ncert.class_no,
            edition: "illustrative",
            chapter: def.ncert.chapter,
            excerpt: t(
              "Placeholder excerpt. The real pipeline supplies verified NCERT passages; this sentence is not quoted from any textbook.",
              "प्लेसहोल्डर अंश। वास्तविक पाइपलाइन सत्यापित एनसीईआरटी अनुच्छेद देगी; यह वाक्य किसी पाठ्यपुस्तक से उद्धृत नहीं है।",
            ),
            source: refSource,
          },
        ]
      : [],
    sources: [newsSource, refSource],
    pyqs: def.unverifiedCandidate
      ? [
          {
            id: `pyq_candidate_${id}`,
            verified: false,
            year: 0,
            exam: "Unverified candidate (illustrative)",
            paper: "unknown",
            question_no: 0,
            original_language: "en",
            original_text: "Unverified candidate record. It is withheld by the interface and never shown as a past question.",
            options: [],
            official_key: null,
            key_source: null,
            match_reason: t("Possible topical match, not verified.", "संभावित विषयगत मेल, सत्यापित नहीं।"),
            source: { id: `${id}_cand_src`, kind: "illustrative", title: "No verified source", page: 1, url: null },
          },
        ]
      : [],
    cards,
  };
  ARTICLES[id] = article;
  ARTICLE_ORDER[EDITION_IDS[edition]].push(id);

  const mcqs: McqQuestion[] = def.mcqs.map((q, i) => {
    const qid = `${id}_q${i + 1}`;
    ANSWER_KEY[qid] = { correct_index: q.correct, explanation: q.explanation, sources: [refSource] };
    QUESTION_META[qid] = { article_id: id, subject: def.subject };
    return { id: qid, subject: def.subject, stem: q.stem, options: q.options };
  });
  const mains: MainsPrompt[] = def.mainsPrompts.map((m, i) => ({
    id: `${id}_m${i + 1}`,
    prompt: m.prompt,
    word_limit: m.word_limit,
    discussion_points: m.points,
  }));
  PRACTICE[id] = { mcqs, mains };
}

for (const def of TOPICS) build("en", def);
for (const def of TOPICS) build("hi", def);
