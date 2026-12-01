# Navodila za objavo (Deploy Notes) 

Ta spletna stran ima vgrajeno samodejno zaznavanje novih različic (`js/version-check.js`), da odprti zavihki pri obiskovalcih ne ostanejo na zastareli kodi JS/CSS po novi objavi.

## 1. Postopek pred vsako objavo (release)

Preden datoteke naložiš na strežnik, poženi skripto za posodobitev različice:

```bash
node scripts/update-version.js
```

ali prek npm:

```bash
npm run release
```

Skripta naredi dvoje:
1. V korenski mapi ustvari/posodobi `version.json` z novo enolično različico.
2. V vseh `.html` datotekah posodobi `?v=RAZLIČICA` na lokalnih CSS in JS povezavah (`css/style.css`, `js/schedule-data.js`, `js/main.js`, `js/version-check.js`).

> **Pomembno:** Ob vsaki objavi je treba na strežnik **obvezno naložiti `version.json`** skupaj z vsemi posodobljenimi HTML, CSS in JS datotekami.

---

## 2. Nastavitve predpomnjenja (Cache-Control) na strežniku

Da brskalnik vedno preveri svežo različico strani in datoteke `version.json`, mora strežnik za vse **HTML datoteke** in **`version.json`** pošiljati glavo `Cache-Control: no-cache` (pri `version.json` priporočamo `no-store, no-cache` ali `no-cache`). Datoteke v `css/` in `js/` imajo parameter `?v=`, zato jih lahko brskalnik varno predpomni dlje časa.

### Primer za nginx

```nginx
# HTML datoteke — vedno preveri na strežniku
location ~* \.html$ {
    add_header Cache-Control "no-cache, must-revalidate" always;
}

# version.json — nikoli ne predpomni zastarele različice
location = /version.json {
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;
}

# CSS in JS z ?v=... — lahko se predpomnijo dlje časa
location ~* \.(css|js)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

### Primer za Apache (`.htaccess`)

```apache
<IfModule mod_headers.c>
    # HTML datoteke — vedno preveri na strežniku
    <FilesMatch "\.html$">
        Header set Cache-Control "no-cache, must-revalidate"
    </FilesMatch>

    # version.json — brez zastarelega predpomnjenja
    <Files "version.json">
        Header set Cache-Control "no-cache, no-store, must-revalidate"
    </Files>
</IfModule>
```
