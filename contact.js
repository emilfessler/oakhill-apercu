/* Formulaire de contact. */
const enFrancais = () => document.documentElement.lang === 'fr';
const dire = (en, fr) => (enFrancais() ? fr : en);
const form = document.querySelector('form[data-destinataire]'), etat = document.getElementById('etat');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const champs = [...form.querySelectorAll('input, textarea')];
  champs.forEach((c) => { const ko = !c.checkValidity(); c.setAttribute('aria-invalid', ko); if (ko) c.setAttribute('aria-describedby', 'etat'); else c.removeAttribute('aria-describedby'); });
  const faux = champs.find((c) => !c.checkValidity());
  if (faux) {
    etat.textContent = faux.type === 'email' && faux.value ? dire('This address looks incomplete. Example: name@example.com', 'Cette adresse semble incomplète. Exemple : nom@exemple.com') : dire('Fill in all three fields to send.', 'Remplissez les trois champs pour envoyer.');
    faux.focus(); return;
  }
  // Comme sur le site actuel : le message s'ouvre dans la messagerie du visiteur, rien n'est stocké ici.
  const { nom, email, message } = Object.fromEntries(new FormData(form));
  location.href = `mailto:${form.dataset.destinataire}?subject=${encodeURIComponent(dire('Message from ', 'Message de ') + nom)}&body=${encodeURIComponent(`${message}\n\n${nom}\n${email}`)}`;
  etat.textContent = dire('Your email app opens with the message ready. It leaves only when you send it there.', 'Votre messagerie s’ouvre avec le message prêt. Il ne part que lorsque vous l’envoyez depuis celle-ci.');
});

