const fs = require('fs');
fs.copyFileSync(__dirname + '/index.html', __dirname + '/.test-page.html');
const script = `
<script>
try {
  langSel.value = "bn-IN";
  langSel.dispatchEvent(new Event("change"));
  textEl.value = "\\u0995\\u09C7\\u09AE\\u09A8 \\u0986\\u099B\\u09CB? \\u0986\\u09AE\\u09BF \\u09AD\\u09BE\\u09B2\\u09CB \\u0986\\u099B\\u09BF";
  let captured = null;
  const orig = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = u => { captured = { text: u.text, lang: u.lang }; };
  speakBtn.onclick();
  speechSynthesis.speak = orig;
  console.log("TESTTEXT " + textEl.value);
  console.log("TESTUTTER " + JSON.stringify(captured));

  // also test roman input forward flow: type roman, speak
  textEl.value = "kemon acho";
  speakBtn.onclick();
  console.log("TESTFWD " + textEl.value + " | " + JSON.stringify(captured));
} catch(e) { console.log("TESTERROR " + e.message); }
</script>
</body>`;
fs.writeFileSync(__dirname + '/.test-page.html', fs.readFileSync(__dirname + '/.test-page.html', 'utf8').replace('</body>', script));
console.log('injected');
