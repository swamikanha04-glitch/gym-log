# Gym Log - mera personal workout log

Sirf mere liye. Ye app sirf record karta hai aur mera apna data dikhata hai. Koi suggestion ya salah nahi deta.
Plain HTML, CSS, JavaScript. Koi login nahi, koi server nahi, koi paid service nahi, koi tracking nahi.

## Laptop par kaise kholein

Sabse aasaan: `index.html` par double-click karo. Ye browser mein khul jaata hai.
(Is tarah offline/install wala hissa kaam nahi karta, par logging poori chalti hai.)

Install wala hissa test karna ho to is folder mein terminal kholo aur chalao:

    python -m http.server 8080

Phir browser mein `http://localhost:8080` kholo. Band karne ke liye terminal mein Ctrl+C.

## Pehli baar

App start body weight aur target body weight puchhta hai. Ye sirf tumhare browser mein save hota hai (code mein nahi). Baad mein Backup tab -> "Body weight settings" mein badal sakte ho.

## Screens

- **Aaj**: aaj ka workout. Har set mein kg aur reps likho. "Pichhli baar" dikhta hai, "Same as last time" se ek tap mein copy. Notes, Abs/Forearms tick, Mobility tick, "Workout done".
- **Body weight**: weight add karo, chart, start se change, target tak kitna baaki.
- **Progress**: har exercise ka best weight, best set, hafte ka chart, hafte ka summary.
- **Ruka hua**: jinka top weight 4+ hafte se nahi badha (sirf facts).
- **Records**: personal records, naye pehle.
- **Routine**: hafte ka chart badlo. Mobility yahin se chalu karo aur apni exercise jodo (koi pehle se bhari nahi hai).
- **History**: purane din kholo aur edit karo.
- **Backup**: JSON backup download / wapas laao. 7 din se backup nahi to halka reminder.

**Video dekho** button har exercise ke paas hai. Ye YouTube par "<exercise ka naam> proper form" ki search naye tab mein kholta hai.

## Data kahan hai

Sirf is browser ke localStorage mein. Browser ka data saaf karoge ya phone badloge to data chala jayega, isliye Backup download karte raho.

## GitHub Pages par free mein dalna (phone par kholne ke liye)

**Zaroori:** sirf `personal/gym-log/` folder ke andar ki files upload karo. Poora `kanha-team` folder kabhi upload mat karna, usme leads jaise private files hain.

1. github.com par account banao / login karo.
2. Naya repository banao, naam jaise `gym-log`. **Public** rakho (free Pages ke liye). Isme sirf ye app hogi.
3. "uploading an existing file" chuno. `gym-log` folder ke andar ki saari files (index.html, app.js, charts.js, style.css, sw.js, manifest.webmanifest, icon.svg, icon-192.png, icon-512.png, README.md) drag karke daalo. Folder `kanha-team` ya `personal` ko upload mat karo.
4. "Commit changes" dabao.
5. Repository ki Settings -> Pages. "Deploy from a branch" -> branch `main`, folder `/ (root)` -> Save.
6. 1-2 minute baad wahi page ek link dikhayega, jaise `https://tumhara-naam.github.io/gym-log/`.
7. Phone ke Chrome mein wo link kholo. Menu (teen dot) -> "Add to Home screen" / "Install app".
8. Ek baar online khol lo, uske baad app offline bhi chalegi.

Dhyan: phone aur laptop ka data alag-alag hota hai. Ek se doosre mein le jaane ke liye Backup download / wapas laao use karo.
Code badal kar dobara upload karo to `sw.js` mein `gymlog-v2` ko `gymlog-v3` kar do.
