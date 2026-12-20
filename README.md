# 日本語

Site personnel pour apprendre le japonais (niveau N5/N4) : leçons par étapes, exercices en contexte, écoute par synthèse vocale, conversation avec Gemini.

Aucune dépendance ni build. Pour le lancer :

```bash
python3 -m http.server 8766
```

puis ouvrir http://localhost:8766.

La clé Gemini se saisit dans les réglages et reste dans le navigateur (localStorage).

- `js/data.js` : contenu des leçons
- `js/readings.js` : lectures alternatives des kanji (distracteurs)
- `js/app.js` : application
