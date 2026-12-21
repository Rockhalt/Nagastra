import { LocalizedText } from '../types';

export interface FirstAidStep {
  id: string;
  stepNumber: number;
  icon: string;
  title: LocalizedText;
  body: LocalizedText;
}

export interface WarningItem {
  id: string;
  title: LocalizedText;
  reason: LocalizedText;
}

export const FIRST_AID_STEPS: FirstAidStep[] = [
  {
    id: 'step-1',
    stepNumber: 1,
    icon: 'call',
    title: {
      en: 'Call 112 & Move to Safety',
      mr: '112 वर कॉल करा आणि सुरक्षित ठिकाणी जा',
      hi: '112 पर कॉल करें और सुरक्षित स्थान पर जाएँ',
    },
    body: {
      en: 'Step away from the snake calmly to prevent a second bite. Call 112 immediately and arrange urgent transport to the nearest hospital with ASV.',
      mr: 'दुसरा दंश टाळण्यासाठी सापापासून शांतपणे दूर व्हा. तात्काळ 112 वर कॉल करा आणि ASV असलेल्या जवळच्या रुग्णालयात जाण्याची व्यवस्था करा.',
      hi: 'दूसरा दंश रोकने के लिए साँप से शांत होकर दूर हटें। तुरंत 112 पर कॉल करें और ASV वाले नज़दीकी अस्पताल जाने की व्यवस्था करें।',
    },
  },
  {
    id: 'step-2',
    stepNumber: 2,
    icon: 'heart',
    title: {
      en: 'Keep the Patient Calm & Still',
      mr: 'रुग्णाला शांत आणि स्थिर ठेवा',
      hi: 'मरीज़ को शांत और स्थिर रखें',
    },
    body: {
      en: 'Panic and movement speed up blood flow and venom spread. Reassure the person, have them lie down, and keep the bitten limb still and slightly below heart level.',
      mr: 'घाबरणे आणि हालचाल केल्याने रक्तप्रवाह वाढून विष वेगाने पसरते. रुग्णाला धीर द्या, झोपवून ठेवा आणि दंश झालेला अवयव स्थिर ठेवा.',
      hi: 'घबराहट और हरकत से रक्त प्रवाह तेज़ होता है और ज़हर जल्दी फैलता है। मरीज़ को आश्वासन दें, लिटाएँ और काटे गए अंग को स्थिर रखें।',
    },
  },
  {
    id: 'step-3',
    stepNumber: 3,
    icon: 'remove-circle-outline',
    title: {
      en: 'Remove Tight Items Immediately',
      mr: 'घट्ट वस्तू तात्काळ काढा',
      hi: 'तंग चीज़ें तुरंत हटाएँ',
    },
    body: {
      en: 'Remove rings, bangles, watches, anklets, shoes, and tight clothing near the bite area before swelling begins.',
      mr: 'सूज येण्यापूर्वी दंश झालेल्या भागाजवळील अंगठ्या, बांगड्या, घड्याळ, पैंजण, बूट व घट्ट कपडे काढून टाका.',
      hi: 'सूजन शुरू होने से पहले काटे गए स्थान के पास की अंगूठी, चूड़ियाँ, घड़ी, पायल, जूते व तंग कपड़े उतार दें।',
    },
  },
  {
    id: 'step-4',
    stepNumber: 4,
    icon: 'bandage-outline',
    title: {
      en: 'Gently Immobilize the Limb',
      mr: 'अवयव हलक्या हाताने स्थिर ठेवा',
      hi: 'अंग को हल्के से स्थिर (इमोबिलाइज़) करें',
    },
    body: {
      en: 'Use a padded splint or sling to keep the limb straight and motionless, like for a fracture. Leave the wound clean and loosely covered with dry cloth if needed.',
      mr: 'हाड मोडल्यावर बांधतात त्याप्रमाणे मऊ आधार (स्प्लिंट) देऊन अवयव सरळ व स्थिर ठेवा. जखम स्वच्छ आणि सुक्या कापडाने सैल झाका.',
      hi: 'फ्रैक्चर की तरह हल्के सहारे (स्प्लिंट) से अंग को सीधा और स्थिर रखें। घाव को साफ व सूखे कपड़े से ढीला ढक दें।',
    },
  },
  {
    id: 'step-5',
    stepNumber: 5,
    icon: 'time',
    title: {
      en: 'Note the Exact Time of Bite',
      mr: 'दंशाची नेमकी वेळ नोंदवा',
      hi: 'सर्पदंश का सही समय नोट करें',
    },
    body: {
      en: 'Use Nagastra’s Bite Timer. Note any symptoms (swelling, drooping eyelids, slurred speech, bleeding) to share accurately with the casualty doctor.',
      mr: 'नागास्त्रचा टायमर सुरू करा. सूज, पापण्या जड होणे, बोलण्यास त्रास किंवा रक्तस्राव अशी लक्षणे डॉक्टरांना अचूक सांगा.',
      hi: 'नागास्त्र का टाइमर चालू करें। सूजन, पलकें झुकना, बोलने में दिक्कत या रक्तस्राव जैसे लक्षण डॉक्टर को सही-सही बताएँ।',
    },
  },
  {
    id: 'step-6',
    stepNumber: 6,
    icon: 'medkit',
    title: {
      en: 'Reach an ASV Hospital Fast',
      mr: 'लवकरात लवकर ASV रुग्णालयात पोहोचा',
      hi: 'जल्द से जल्द ASV अस्पताल पहुँचें',
    },
    body: {
      en: 'Carry or drive the patient—do NOT let them walk. Call ahead to confirm ASV availability, and never waste time trying to catch or kill the snake.',
      mr: 'रुग्णाला चालायला देऊ नका; वाहनाने किंवा उचलून न्या. जाण्यापूर्वी ASV ची खात्री करा आणि साप पकडण्यात किंवा मारण्यात वेळ घालवू नका.',
      hi: 'मरीज़ को पैदल न चलने दें; वाहन से ले जाएँ। पहुँचने से पहले ASV की पुष्टि करें और साँप पकड़ने या मारने में समय न गँवाएँ।',
    },
  },
];

export const DO_NOT_ITEMS: WarningItem[] = [
  {
    id: 'dont-cut',
    title: {
      en: 'DO NOT cut or incise the wound',
      mr: 'जखम कापू किंवा चिरू नका',
      hi: 'घाव को काटें या चीरा न लगाएँ',
    },
    reason: {
      en: 'Cutting does not remove venom and causes severe bleeding, nerve damage, and dangerous infections.',
      mr: 'कापल्याने विष निघत नाही; उलट जास्त रक्तस्राव, नसांना इजा आणि गंभीर संसर्ग होतो.',
      hi: 'काटने से ज़हर नहीं निकलता; बल्कि भारी रक्तस्राव, नसों को नुकसान और खतरनाक संक्रमण होता है।',
    },
  },
  {
    id: 'dont-suck',
    title: {
      en: 'DO NOT try to suck out the venom',
      mr: 'तोंडाने विष चोखण्याचा प्रयत्न करू नका',
      hi: 'मुँह से ज़हर चूसने की कोशिश न करें',
    },
    reason: {
      en: 'Suction fails to pull venom from tissue and introduces mouth bacteria into the wound while endangering the helper.',
      mr: 'तोंडाने विष बाहेर येत नाही; त्यामुळे जखमेत जंतुसंसर्ग होतो आणि मदत करणाऱ्यालाही धोका होतो.',
      hi: 'चूसने से ज़हर नहीं निकलता, घाव में बैक्टीरिया फैलते हैं और मदद करने वाले को भी खतरा होता है।',
    },
  },
  {
    id: 'dont-tourniquet',
    title: {
      en: 'DO NOT tie a tight tourniquet or rope',
      mr: 'घट्ट दोरी किंवा टूर्निकेट बांधू नका',
      hi: 'कसकर रस्सी या टूर्निकेट न बाँधें',
    },
    reason: {
      en: 'Tight bands cut off blood supply, risking gangrene and limb loss, and cause a dangerous venom surge when released.',
      mr: 'घट्ट बांधल्यामुळे रक्तपुरवठा थांबतो, अवयव गमवावा लागू शकतो आणि दोरी सोडल्यावर विष एकदम शरीरात पसरते.',
      hi: 'कसकर बाँधने से रक्त प्रवाह रुक जाता है, अंग खराब (गैंगरीन) हो सकता है और खोलने पर ज़हर तेज़ी से फैलता है।',
    },
  },
  {
    id: 'dont-ice',
    title: {
      en: 'DO NOT apply ice, heat, or electric shock',
      mr: 'बर्फ, गरम शेक किंवा विजेचा धक्का देऊ नका',
      hi: 'बर्फ, गर्मी या बिजली का झटका न दें',
    },
    reason: {
      en: 'These worsen tissue destruction and delay life-saving hospital anti-venom care.',
      mr: 'यामुळे पेशींचे नुकसान वाढते आणि रुग्णालयातील उपचारांना उशीर होतो.',
      hi: 'इनसे ऊतकों को अधिक नुकसान होता है और जीवनरक्षक ASV उपचार में देरी होती है।',
    },
  },
  {
    id: 'dont-herbal',
    title: {
      en: 'DO NOT rely on herbal pastes, mantras, or alcohol',
      mr: 'झाडपाला, मंत्रतंत्र किंवा दारूवर अवलंबून राहू नका',
      hi: 'जड़ी-बूटी, झाड़-फूँक या शराब पर भरोसा न करें',
    },
    reason: {
      en: 'Anti-Snake Venom (ASV) given by doctors is the ONLY scientifically proven cure for venomous snakebite.',
      mr: 'विषारी सर्पदंशावर डॉक्टरांनी दिलेले अँटी-स्नेक व्हेनम (ASV) हाच एकमेव शास्त्रीय उपचार आहे.',
      hi: 'विषैले सर्पदंश का डॉक्टर द्वारा दिया जाने वाला एंटी-स्नेक वेनम (ASV) ही एकमात्र वैज्ञानिक इलाज है।',
    },
  },
  {
    id: 'dont-chase',
    title: {
      en: 'DO NOT chase, kill, or carry a live snake',
      mr: 'सापामागे लागू नका किंवा जिवंत साप सोबत नेऊ नका',
      hi: 'साँप का पीछा न करें या ज़िंदा साँप साथ न ले जाएँ',
    },
    reason: {
      en: 'This causes additional bites. Indian Polyvalent ASV covers the major venomous species without needing the snake.',
      mr: 'यामुळे पुन्हा दंश होऊ शकतो. भारतात पॉलीव्हॅलेंट ASV चारही प्रमुख विषारी सापांसाठी लागू होते.',
      hi: 'इससे दोबारा काटने का खतरा होता है। भारतीय पॉलीवैलेंट ASV प्रमुख विषैले साँपों के लिए उपलब्ध है।',
    },
  },
];

export interface SymptomSign {
  id: string;
  system: 'neuro' | 'hemo' | 'general';
  label: LocalizedText;
}

export const RED_FLAG_ENTRIES: SymptomSign[] = [
  {
    id: 'ptosis',
    system: 'neuro',
    label: {
      en: 'Drooping eyelids (ptosis), double vision, or difficulty opening mouth',
      mr: 'पापण्या जड होऊन खाली येणे, दुहेरी दिसणे किंवा तोंड उघडण्यास त्रास',
      hi: 'पलकें झुकना, धुँधला/दोहरा दिखना या मुँह खोलने में कठिनाई',
    },
  },
  {
    id: 'speech_breath',
    system: 'neuro',
    label: {
      en: 'Slurred speech, trouble swallowing, or weak breathing',
      mr: 'अस्पष्ट बोलणे, गिळण्यास त्रास किंवा श्वास घेण्यास अडचण',
      hi: 'बोलने में लड़खड़ाहट, निगलने या साँस लेने में तकलीफ',
    },
  },
  {
    id: 'swelling',
    system: 'hemo',
    label: {
      en: 'Rapidly spreading swelling, blistering, or severe pain around bite',
      mr: 'दंशाभोवती वेगाने पसरणारी सूज, फोड किंवा तीव्र वेदना',
      hi: 'काटने की जगह तेज़ी से बढ़ती सूजन, फफोले या तेज दर्द',
    },
  },
  {
    id: 'bleeding',
    system: 'hemo',
    label: {
      en: 'Unusual bleeding from gums, nose, bite site, or dark/bloody urine',
      mr: 'हिरड्या, नाक, जखमेतून रक्तस्राव किंवा लघवीत रक्त येणे',
      hi: 'मसूड़ों, नाक, घाव से खून बहना या गहरे/खूनी रंग का पेशाब',
    },
  },
  {
    id: 'nausea_faint',
    system: 'general',
    label: {
      en: 'Nausea, vomiting, stomach pain, dizziness, or fainting',
      mr: 'मळमळ, उलटी, पोटदुखी, चक्कर येणे किंवा बेशुद्ध पडणे',
      hi: 'जी मिचलाना, उल्टी, पेट दर्द, चक्कर आना या बेहोशी',
    },
  },
];

export const RED_FLAG_SIGNS: LocalizedText[] = RED_FLAG_ENTRIES.map((e) => e.label);
