// English, Hindi and Marathi for every screen a shop-floor user or supplier touches.
// Each entry is [en, hi, mr].

const S = {
  tagline: ['Find the spare that fits, nearby', 'पास ही सही स्पेयर पार्ट खोजें', 'जवळच योग्य सुटा भाग शोधा'],
  nav_sos: ['SOS', 'SOS', 'SOS'],
  nav_stores: ['My stores', 'मेरा स्टोर', 'माझे स्टोअर'],
  nav_network: ['Network', 'नेटवर्क', 'नेटवर्क'],
  nav_pulse: ['Pulse', 'आँकड़े', 'आकडेवारी'],
  nav_how: ['How it works', 'कैसे काम करता है', 'कसे चालते'],
  demo_note: ['Demo sandbox: you are {name}, {area}. All firms and stock are sample data.', 'डेमो: आप {name}, {area} हैं। सभी फर्म और स्टॉक नमूना डेटा हैं।', 'डेमो: तुम्ही {name}, {area} आहात. सर्व कंपन्या आणि साठा नमुना डेटा आहे.'],
  reset: ['Reset demo', 'डेमो रीसेट', 'डेमो रीसेट'],

  hero_title: ['Line stopped? Say what broke.', 'लाइन बंद है? बताइए क्या खराब हुआ।', 'लाईन बंद आहे? काय खराब झालं ते सांगा.'],
  hero_sub: ['Type or speak it the way you would tell your store-keeper.', 'जैसे स्टोर वाले को बताते हैं, वैसे ही लिखें या बोलें।', 'स्टोअरवाल्याला सांगता तसं लिहा किंवा बोला.'],
  input_ph: ['e.g. 6205 2RS C3 bearing, 2 nos', 'जैसे: 6205 2RS C3 बेयरिंग, 2 नग', 'उदा. 6205 2RS C3 बेअरिंग, 2 नग'],
  speak: ['Speak', 'बोलें', 'बोला'],
  listening: ['Listening…', 'सुन रहे हैं…', 'ऐकत आहे…'],
  find: ['Find it', 'खोजें', 'शोधा'],
  try: ['Try', 'आज़माएँ', 'करून पाहा'],
  machines_title: ['Or tap the part on the stopped machine', 'या बंद मशीन का पार्ट चुनें', 'किंवा बंद मशीनचा पार्ट निवडा'],
  sticker: ['QR sticker', 'QR स्टिकर', 'QR स्टिकर'],
  your_requests: ['Your requests', 'आपकी माँगें', 'तुमच्या मागण्या'],
  understood: ['What I understood', 'मैंने यह समझा', 'मला हे समजलं'],
  qty: ['Quantity', 'मात्रा', 'नग'],
  cost_hr: ['Loss per stopped hour (₹)', 'हर बंद घंटे का नुकसान (₹)', 'बंद असलेल्या तासाचं नुकसान (₹)'],
  dont_know: ['Don’t know', 'पता नहीं', 'माहीत नाही'],
  need_more: ['Add the number or size printed on the old part, so the fit can be checked.', 'पुराने पार्ट पर लिखा नंबर या साइज़ जोड़ें, तभी मिलान होगा।', 'जुन्या पार्टवर लिहिलेला नंबर किंवा साइज लिहा, म्हणजे जुळणी तपासता येईल.'],
  restart_by: ['Line could restart by', 'लाइन चालू हो सकती है', 'लाईन सुरू होऊ शकते'],
  if_confirmed: ['if the first source confirms', 'अगर पहला स्रोत हाँ कहे', 'पहिल्याने होकार दिला तर'],
  send_sos: ['Send SOS to the best {n}', 'सबसे अच्छे {n} को SOS भेजें', 'सर्वोत्तम {n} जणांना SOS पाठवा'],
  privacy_line: ['Names appear only after you confirm. Nobody can browse anyone’s stock.', 'नाम पक्का करने के बाद ही दिखते हैं। कोई किसी का स्टॉक नहीं देख सकता।', 'नक्की केल्यावरच नावे दिसतात. कोणीही कोणाचा साठा पाहू शकत नाही.'],
  sources: ['{n} possible sources', '{n} संभावित स्रोत', '{n} संभाव्य स्रोत'],
  filtered: ['{n} near-misses filtered out', '{n} मिलते-जुलते पर गलत पार्ट हटाए', '{n} सारखे पण चुकीचे पार्ट वगळले'],
  none_found: ['No nearby source handles this part yet. Send it anyway to record the demand.', 'पास में अभी कोई यह पार्ट नहीं रखता। माँग दर्ज करने के लिए फिर भी भेजें।', 'जवळ सध्या कोणी हा पार्ट ठेवत नाही. मागणी नोंदवण्यासाठी तरीही पाठवा.'],
  km: ['km', 'किमी', 'किमी'],
  min: ['min', 'मिनट', 'मिनिटे'],
  lends: ['Can lend', 'उधार दे सकते हैं', 'उसने देऊ शकतात'],

  v_exact: ['Exact match', 'बिल्कुल वही', 'अगदी तोच'],
  v_fits: ['Fits', 'लगेगा', 'बसेल'],
  v_care: ['Fits, take care', 'लगेगा, ध्यान दें', 'बसेल, काळजी घ्या'],
  v_change: ['Needs a change', 'बदलाव करना होगा', 'बदल करावा लागेल'],
  v_ask: ['Not confirmed, ask', 'पक्का नहीं, पूछें', 'खात्री नाही, विचारा'],
  v_no: ['Will not fit', 'नहीं लगेगा', 'बसणार नाही'],

  t_searching: ['Asking nearby sources', 'पास के स्रोतों से पूछ रहे हैं', 'जवळच्या स्रोतांना विचारत आहोत'],
  t_offered: ['Part found. Confirm one.', 'पार्ट मिल गया। एक को पक्का करें।', 'पार्ट सापडला. एकाला नक्की करा.'],
  t_confirmed: ['Confirmed. Send someone to collect.', 'पक्का हुआ। किसी को लेने भेजें।', 'नक्की झालं. कोणाला तरी आणायला पाठवा.'],
  t_picked_up: ['Part is on the way', 'पार्ट रास्ते में है', 'पार्ट वाटेत आहे'],
  t_done: ['Line running again', 'लाइन फिर चालू', 'लाईन पुन्हा सुरू'],
  t_unfilled: ['Nobody nearby has it', 'पास में किसी के पास नहीं है', 'जवळ कोणाकडेही नाही'],
  t_cancelled: ['Request cancelled', 'माँग रद्द', 'मागणी रद्द'],
  t_down_for: ['Line down for', 'लाइन बंद है', 'लाईन बंद आहे'],
  t_widen: ['Asking more sources in', 'और लोगों से पूछेंगे', 'आणखी लोकांना विचारू'],
  t_round: ['Round {n}', 'दौर {n}', 'फेरी {n}'],
  t_confirm: ['Confirm this one', 'इसे पक्का करें', 'हा नक्की करा'],
  t_phone: ['Open their phone', 'उनका फ़ोन खोलें', 'त्यांचा फोन उघडा'],
  t_simulate: ['Simulate replies (demo)', 'जवाब का डेमो चलाएँ', 'उत्तरांचा डेमो चालवा'],
  t_demo_hint: ['No real firms are connected. Open a phone to answer as that supplier, or simulate the replies.', 'कोई असली फर्म जुड़ी नहीं है। सप्लायर बनकर जवाब देने के लिए फ़ोन खोलें, या डेमो चलाएँ।', 'खऱ्या कंपन्या जोडलेल्या नाहीत. पुरवठादार म्हणून उत्तर देण्यासाठी फोन उघडा, किंवा डेमो चालवा.'],
  t_code: ['Pickup code', 'पिकअप कोड', 'पिकअप कोड'],
  t_code_help: ['Tell this to whoever goes to collect. The seller must enter it.', 'लेने जाने वाले को यह बताएँ। विक्रेता इसे डालेगा।', 'आणायला जाणाऱ्याला हा सांगा. विक्रेता तो टाकेल.'],
  t_fitted: ['Part fitted, line running', 'पार्ट लग गया, लाइन चालू', 'पार्ट बसवला, लाईन सुरू'],
  t_cancel: ['Cancel request', 'माँग रद्द करें', 'मागणी रद्द करा'],
  t_directions: ['Directions', 'रास्ता देखें', 'रस्ता पाहा'],
  t_return_due: ['Borrowed part: return or replace by {date}', 'उधार पार्ट: {date} तक लौटाएँ या बदलें', 'उसना पार्ट: {date} पर्यंत परत करा किंवा बदला'],
  t_returned: ['Mark as returned', 'लौटा दिया', 'परत केला'],
  t_returned_done: ['Loan closed', 'उधार पूरा हुआ', 'उसनवारी पूर्ण'],
  t_timeline: ['What happened', 'क्या-क्या हुआ', 'काय काय झालं'],
  t_found_in: ['First yes in', 'पहला “हाँ”', 'पहिला होकार'],
  t_total: ['Line down, total', 'लाइन कुल बंद', 'लाईन एकूण बंद'],
  t_restart: ['Restart by', 'चालू होगी', 'सुरू होईल'],
  st_sent: ['Alert sent', 'संदेश भेजा', 'संदेश पाठवला'],
  st_seen: ['Seen', 'देख लिया', 'पाहिलं'],
  st_yes: ['Has it', 'उनके पास है', 'त्यांच्याकडे आहे'],
  st_no: ['Does not have it', 'उनके पास नहीं', 'त्यांच्याकडे नाही'],
  st_released: ['Not needed now', 'अब ज़रूरत नहीं', 'आता गरज नाही'],
  st_chosen: ['Chosen', 'चुना गया', 'निवडलं'],

  s_title: ['A nearby factory’s line is stopped', 'पास की एक फैक्ट्री की लाइन बंद है', 'जवळच्या एका कारखान्याची लाईन बंद आहे'],
  s_away: ['{km} km from you, in {area}', 'आपसे {km} किमी, {area}', 'तुमच्यापासून {km} किमी, {area}'],
  s_need: ['They need', 'उन्हें चाहिए', 'त्यांना हवं आहे'],
  s_pieces: ['Qty {n}', '{n} नग', '{n} नग'],
  s_record: ['In your list', 'आपकी सूची में', 'तुमच्या यादीत'],
  s_yes: ['Yes, I have it', 'हाँ, मेरे पास है', 'हो, माझ्याकडे आहे'],
  s_similar: ['I have a similar one', 'मिलता-जुलता है', 'मिळताजुळता आहे'],
  s_no: ['No, I don’t', 'नहीं है', 'नाही आहे'],
  s_type: ['Type the number printed on your part', 'आपके पार्ट पर लिखा नंबर डालें', 'तुमच्या पार्टवर लिहिलेला नंबर टाका'],
  s_ready: ['Ready in', 'कितनी देर में तैयार?', 'किती वेळात तयार?'],
  s_now: ['Now', 'अभी', 'आत्ता'],
  s_30: ['30 min', '30 मिनट', '30 मिनिटे'],
  s_120: ['2 hours', '2 घंटे', '2 तास'],
  s_tom: ['Tomorrow', 'कल', 'उद्या'],
  s_howmany: ['How many can you give?', 'कितने दे सकते हैं?', 'किती देऊ शकता?'],
  s_price: ['Price per piece ₹ (optional)', 'एक नग की कीमत ₹ (ज़रूरी नहीं)', 'एका नगाची किंमत ₹ (ऐच्छिक)'],
  s_lend: ['Lend, return later', 'उधार, बाद में वापस', 'उसना, नंतर परत'],
  s_sell: ['Sell', 'बेचेंगे', 'विकणार'],
  s_photo: ['Add a photo of the label', 'लेबल का फोटो जोड़ें', 'लेबलचा फोटो जोडा'],
  s_send: ['Send reply', 'जवाब भेजें', 'उत्तर पाठवा'],
  s_back: ['Back', 'पीछे', 'मागे'],
  s_wont_fit: ['That one will not fit', 'वह पार्ट नहीं लगेगा', 'तो पार्ट बसणार नाही'],
  s_waiting: ['Sent. Waiting for the factory to confirm.', 'भेज दिया। फैक्ट्री के पक्का करने का इंतज़ार है।', 'पाठवलं. कारखान्याच्या होकाराची वाट पाहत आहोत.'],
  s_noted: ['Thank you. You will not be asked for this part again soon.', 'धन्यवाद। कुछ दिन इस पार्ट के लिए नहीं पूछेंगे।', 'धन्यवाद. काही दिवस या पार्टसाठी विचारणार नाही.'],
  s_chosen: ['{name} chose you', '{name} ने आपको चुना है', '{name} ने तुम्हाला निवडलं आहे'],
  s_code: ['Ask the person collecting for the 4-digit code', 'लेने आए व्यक्ति से 4 अंकों का कोड पूछें', 'घ्यायला आलेल्या व्यक्तीकडून 4 अंकी कोड घ्या'],
  s_handover: ['I have handed it over', 'मैंने पार्ट दे दिया', 'मी पार्ट दिला'],
  s_done: ['Handed over. Thank you for getting a line running.', 'पार्ट दे दिया। एक लाइन चालू कराने के लिए धन्यवाद।', 'पार्ट दिला. एक लाईन सुरू करायला मदत केल्याबद्दल धन्यवाद.'],
  s_closed: ['This is no longer needed. Thank you.', 'अब इसकी ज़रूरत नहीं है। धन्यवाद।', 'आता याची गरज नाही. धन्यवाद.'],
  s_nologin: ['No app, no login. Your stock list stays private.', 'कोई ऐप या लॉगिन नहीं। आपका स्टॉक निजी रहता है।', 'ॲप किंवा लॉगिन नाही. तुमचा साठा खाजगी राहतो.'],

  r_same: ['Matches everything you told me.', 'आपकी बताई हर बात से मेल खाता है।', 'तुम्ही सांगितलेल्या सर्व गोष्टी जुळतात.'],
  ranked: ['Ranked by how soon it can reach you. A weaker fit or an old stock record pushes a source down.', 'कितनी जल्दी पहुँच सकता है, उसी क्रम में। कमज़ोर मिलान या पुराना रिकॉर्ड हो तो क्रम नीचे।', 'किती लवकर पोहोचू शकतो त्या क्रमाने. कमी जुळणी किंवा जुनी नोंद असल्यास क्रम खाली.'],
  cat_bearing: ['Bearing', 'बेयरिंग', 'बेअरिंग'],
  cat_vbelt: ['V-belt', 'वी-बेल्ट', 'व्ही-बेल्ट'],
  cat_sensor: ['Proximity sensor', 'प्रॉक्सिमिटी सेंसर', 'प्रॉक्सिमिटी सेन्सर'],
  cat_valve: ['Solenoid valve', 'सोलेनॉइड वाल्व', 'सोलेनॉइड व्हॉल्व्ह'],
  cat_contactor: ['Contactor', 'कॉन्टैक्टर', 'कॉन्टॅक्टर'],
  cat_oilseal: ['Oil seal', 'ऑयल सील', 'ऑइल सील'],
  cat_other: ['Other part', 'अन्य पार्ट', 'इतर सुटा भाग'],
  type_factory: ['Factory', 'फैक्ट्री', 'कारखाना'],
  type_dealer: ['Dealer', 'डीलर', 'डीलर'],
  type_repair: ['Repair shop', 'रिपेयर दुकान', 'दुरुस्ती दुकान'],
  f_today: ['Confirmed today', 'आज पक्का किया', 'आज खात्री केली'],
  f_fresh: ['Confirmed {n} d ago', '{n} दिन पहले पक्का', '{n} दिवसांपूर्वी खात्री'],
  f_recent: ['Listed {n} d ago', '{n} दिन पहले सूची में', '{n} दिवसांपूर्वी यादीत'],
  f_old: ['Record {n} months old', 'रिकॉर्ड {n} महीने पुराना', 'नोंद {n} महिने जुनी'],
  f_none: ['No stock record', 'स्टॉक की जानकारी नहीं', 'साठ्याची नोंद नाही'],
  t_scan: ['Or scan to answer from a real phone', 'या स्कैन करके असली फ़ोन से जवाब दें', 'किंवा स्कॅन करून खऱ्या फोनवरून उत्तर द्या'],
  t_followup: ['Still searching for the rest →', 'बाकी नग की खोज जारी →', 'उरलेल्या नगांचा शोध सुरू →'],

  i_title: ['Your alerts', 'आपके संदेश', 'तुमचे संदेश'],
  i_keep: ['Keep this page open. It rings when a neighbour needs a part you may have.', 'यह पेज खुला रखें। पड़ोसी को आपके पास वाला पार्ट चाहिए होगा तो घंटी बजेगी।', 'हे पान उघडं ठेवा. शेजाऱ्याला तुमच्याकडचा पार्ट लागला की घंटी वाजेल.'],
  i_sound: ['Turn on the ring', 'घंटी चालू करें', 'घंटी सुरू करा'],
  i_on: ['Ring is on', 'घंटी चालू है', 'घंटी सुरू आहे'],
  i_none: ['No one needs a part from you right now.', 'अभी किसी को आपसे पार्ट नहीं चाहिए।', 'सध्या कोणाला तुमच्याकडून पार्ट नको आहे.'],
  i_answer: ['Answer', 'जवाब दें', 'उत्तर द्या'],
  i_waiting: ['You said yes', 'आपने हाँ कहा', 'तुम्ही हो म्हणालात'],
  i_chosen: ['They chose you', 'आपको चुना गया', 'तुमची निवड झाली'],
  i_stock: ['Add your stock, one part per line (optional)', 'अपना स्टॉक जोड़ें, हर लाइन में एक पार्ट (ऐच्छिक)', 'तुमचा साठा जोडा, प्रत्येक ओळीत एक पार्ट (ऐच्छिक)'],
  i_save: ['Save', 'सहेजें', 'जतन करा'],
  i_saved: ['{n} lines saved. {total} in your private list.', '{n} लाइन सहेजीं। आपकी निजी सूची में {total}।', '{n} ओळी जतन झाल्या. तुमच्या खाजगी यादीत {total}.'],
};

// Questions asked by the fit checker, keyed "category.attribute".
const Q = {
  'bearing.seal': [null, ['पुराने बेयरिंग में गोलियाँ किससे ढकी हैं?', 'काली या लाल रबर = 2RS. धातु की चपटी प्लेट = ZZ. गोलियाँ दिखें तो खुला।'], ['जुन्या बेअरिंगमध्ये गोळे कशाने झाकलेले आहेत?', 'काळं किंवा लाल रबर = 2RS. धातूची चपटी चकती = ZZ. गोळे दिसत असतील तर उघडं.']],
  'bearing.clearance': [null, ['क्या पुराने बेयरिंग पर C3 लिखा है?', 'C3 यानी अंदर थोड़ी ज़्यादा जगह। मोटर के बेयरिंग में अक्सर ज़रूरी।'], ['जुन्या बेअरिंगवर C3 लिहिलं आहे का?', 'C3 म्हणजे आत थोडी जास्त जागा. मोटरच्या बेअरिंगला बहुतेक लागते.']],
  'sensor.output': [null, ['PNP या NPN?', 'सेंसर के लेबल या वायरिंग चित्र पर लिखा होता है।'], ['PNP की NPN?', 'सेन्सरच्या लेबलवर किंवा वायरिंग आकृतीवर लिहिलेलं असतं.']],
  'sensor.contact': [null, ['NO या NC?', 'लेबल पर NO या NC देखें।'], ['NO की NC?', 'लेबलवर NO किंवा NC पाहा.']],
  'sensor.supply': [null, ['सेंसर को कौन सा वोल्टेज मिलता है?', 'PLC में जाते 3 पतले तार हों तो आमतौर पर 24 V DC.'], ['सेन्सरला कोणतं व्होल्टेज मिळतं?', 'PLC ला जाणाऱ्या 3 बारीक वायर असतील तर बहुतेक 24 V DC.']],
  'valve.coil': [null, ['कॉइल पर क्या लिखा है?', 'वाल्व के ऊपर काले हिस्से पर वोल्टेज लिखा होता है।'], ['कॉइलवर काय लिहिलं आहे?', 'व्हॉल्व्हवरच्या काळ्या भागावर व्होल्टेज लिहिलेलं असतं.']],
  'valve.port': [null, ['पाइप पोर्ट का साइज़?', 'छोटे सिलेंडर में 1/4 इंच सबसे आम है।'], ['पाइप पोर्टचा साइज?', 'लहान सिलिंडरवर 1/4 इंच सर्वात सामान्य.']],
  'contactor.coil': [null, ['कॉइल वोल्टेज कितना है?', 'A1 और A2 टर्मिनल के पास लिखा होता है।'], ['कॉइल व्होल्टेज किती?', 'A1 आणि A2 टर्मिनलजवळ लिहिलेलं असतं.']],
};

const LANGS = ['en', 'hi', 'mr'];
export const LANG_NAMES = { en: 'EN', hi: 'हिं', mr: 'मरा' };
export const SPEECH_LOCALE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

const read = () => {
  try { return localStorage.getItem('ps_lang'); } catch { return null; }
};
const fromUrl = new URLSearchParams(location.search).get('lang');
export let lang = [fromUrl, read(), 'en'].find((l) => LANGS.includes(l));

export function setLang(next) {
  lang = LANGS.includes(next) ? next : 'en';
  document.documentElement.lang = lang;
  try { localStorage.setItem('ps_lang', lang); } catch { /* private window */ }
}
document.documentElement.lang = lang;

export function t(key, values = {}) {
  const entry = S[key];
  const text = entry ? entry[LANGS.indexOf(lang)] : key;
  return text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
}

// Answer buttons that contain words; the rest (PNP, 24 V DC, 1/4") are the same in every language.
const O = {
  'bearing.seal.2RS': ['रबर सील (2RS)', 'रबर सील (2RS)'],
  'bearing.seal.ZZ': ['धातु शील्ड (ZZ)', 'धातूचे शील्ड (ZZ)'],
  'bearing.seal.OPEN': ['खुला, गोलियाँ दिखती हैं', 'उघडं, गोळे दिसतात'],
  'bearing.clearance.C3': ['हाँ, C3', 'हो, C3'],
  'bearing.clearance.CN': ['नहीं, कुछ नहीं लिखा', 'नाही, काही लिहिलेलं नाही'],
  'sensor.contact.NO': ['NO (आम तौर पर खुला)', 'NO (सामान्यतः उघडा)'],
  'sensor.contact.NC': ['NC (आम तौर पर बंद)', 'NC (सामान्यतः बंद)'],
};
export const option = (category, key, value, fallback) => (lang === 'en' ? fallback : O[`${category}.${key}.${value}`]?.[lang === 'hi' ? 0 : 1] ?? fallback);

export const sourceName = (s) => (s.revealed ? s.name : `${s.verified ? '✔ ' : ''}${t(`type_${s.type}`)} · ${s.area}`);

export const freshLabel = (f) => {
  if (f.level === 'none') return t('f_none');
  if (f.level === 'old') return t('f_old', { n: Math.round(f.days / 30) });
  return f.days <= 0 ? t('f_today') : t(`f_${f.level}`, { n: f.days });
};

export function question(category, q) {
  const local = Q[`${category}.${q.key}`]?.[LANGS.indexOf(lang)];
  return local ? { ask: local[0], help: local[1] } : { ask: q.ask, help: q.help };
}
