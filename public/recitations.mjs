export const spokenSource='https://librivox.org/selected-ghazals-of-ghalib-by-mirza-ghalib';
export const tarannumSource='https://www.youtube.com/watch?v=f0siXm5MpwA';
const archive='https://archive.org/download/ghazals_ghalib_0809_librivox/';
export const recordings=[
  ['aahkochaahyea','Aah ko chahiye','ek-umr-tasir'],
  ['aashiq','Aashiq'],['aeinakyun','Aaina kyun'],['baghtujhbin','Baagh tujh bin'],
  ['bisateijz','Bisaat-e-ijz'],['chahiyeachon','Chahiye achhon'],['damanedil','Daaman-e-dil'],
  ['dardsay','Dard se'],['deherman','Dahr mein'],['dilhinaheen','Dil hi nahin'],
  ['dyayaronnay','Diya yaaron ne'],['garkhamshi','Gar khamoshi'],['ghuncha','Ghuncha'],
  ['ishiqsay','Ishq se'],['jabbataqreeb','Jab ba-taqreeb'],['jabtakdahan','Jab tak dahan'],
  ['jehantera','Jahaan tera'],['kabhinaki','Kabhi na ki'],['karkhanaysay','Kaarkhane se'],
  ['kehtayho','Kehte ho'],['kohkay','Koh ke'],['kyatanghum','Kya tang hum'],
  ['masjidkay','Masjid ke'],['mudathuihey','Muddat hui hai'],['nagulenghma','Na gul-e-naghma'],
  ['naqshfryadi','Naqsh fariyaadi'],['paonmay','Paaon mein'],['phermujhay','Phir mujhe'],
  ['phirkuchisdil','Phir kuchh is dil'],['safayhayrate','Safha-e-hairat'],['sergushtagi','Sargashtagi'],
  ['shokherrang','Shokhi-e-rang'],['warsta','Waarasta'],['washat','Wahshat'],['woakaykhab','Wo aa ke khwab']
].map(([id,title,entry])=>({id,title,entry,url:archive+id+'_ghalib.mp3'}));
