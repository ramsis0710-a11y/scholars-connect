# Contexte & Règles du projet Scholars Connect (MBA-CONSULT)

- **Application :** Scholars Connect (`https://scholars-connect-app.onrender.com`)
- **Version de référence verrouillée :** Tag Git `v1.2.2-STABLE-2026-11-27` (sauvegardes locales dans `C:\Sauvegarde_PC\Plateforme_v1.2.2_*`).
- **Dépôt local :** `C:\Users\ramsi\Desktop\scholars-connect-clean` (branche `main`, déploiement automatique sur Render).

## Contraintes techniques strictes (ne jamais enfreindre)
1. **Encodage :** Toujours enregistrer les fichiers en UTF-8 sans BOM. Aucun caractère corrompu (`U+FFFD` ou `Ã`).
2. **Sécurité CSP (Content-Security-Policy) :** Aucun script `<script>` inline non autorisé dans les fichiers HTML de `public/`. Tout le JS doit être dans des fichiers `.js` externes validés par `node --check`.
3. **API & Fonctionnalités protégées :**
   - Conserver intactes les routes d'historique (`/api/history`).
   - Ne pas altérer les fonctionnalités vocales (`SpeechRecognition`, `getUserMedia`, `mediaDevices`).
4. **Déploiement & Git :** Avant toute modification majeure, créer un tag de sauvegarde `avant-modif-YYYY-MM-DD_HHmm`.
