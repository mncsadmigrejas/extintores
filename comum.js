/* Partes usadas pelo app das igrejas e pelo painel */
(function () {
  var C = window.EXT_CONFIG || {};
  var X = window.X = {};
  X.TIPOS = [
    { id: 'Água (AP)', nome: 'Água', dica: 'Rótulo verde ou escrito “Água”', cor: '#12804A', txt: 'ÁGUA', caps: ['10 L'] },
    { id: 'CO2', nome: 'CO2', dica: 'Tem uma corneta preta ou laranja na ponta', cor: '#1457A8', txt: 'CO₂', caps: ['4 kg', '6 kg', '10 kg'] },
    { id: 'Pó ABC', nome: 'Pó ABC', dica: 'Escrito “Pó ABC” ou “Pó para classes ABC”', cor: '#FFFFFF', txt: 'ABC', caps: ['4 kg', '6 kg', '8 kg', '10 kg', '12 kg'] },
    { id: 'Pó BC', nome: 'Pó BC', dica: 'Escrito “Pó químico – BC”', cor: '#26282B', txt: 'BC', caps: ['4 kg', '6 kg', '8 kg', '10 kg', '12 kg'] },
    { id: 'Outro', nome: 'Outro', dica: 'Espuma, classe K e outros', cor: '#8A5A00', txt: '•••', caps: ['6 L', '9 L', '10 L'] },
    { id: 'Não identificado', nome: 'Não sei', dica: 'Mande uma foto do rótulo que nós conferimos', cor: '#7A8087', txt: '?', caps: [] }
  ];
  X.tipo = function (id) { return X.TIPOS.filter(function (t) { return t.id === id; })[0] || X.TIPOS[5]; };
  X.LOCAIS = ['Entrada', 'Templo', 'Altar / palco', 'Mesa de som', 'Corredor', 'Escada', 'Sala das crianças', 'Secretaria', 'Cozinha', 'Cantina', 'Loja', 'Banheiros', 'Quadro de luz', 'Depósito', 'Estacionamento', 'Área externa'];
  X.PROBLEMAS = ['Sem lacre', 'Ponteiro fora do verde', 'Mangueira ruim', 'Amassado ou enferrujado', 'Sem placa na parede', 'Acesso bloqueado', 'No chão, sem suporte'];
  X.MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  X.MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  X.$ = function (s, r) { return (r || document).querySelector(s); };
  X.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  X.nomeIgreja = function (n) { return 'Mananciais ' + n; };
  X.mesAno = function (r) { return r ? X.MESES_L[Number(r.slice(5)) - 1] + ' de ' + r.slice(0, 4) : ''; };
  X.dataBR = function (d) { d = d ? new Date(d) : new Date(); return d.toLocaleDateString('pt-BR'); };
  X.soma = function (l, f) { return l.reduce(function (s, i) { return s + (!f || f(i) ? Number(i.quantidade) || 1 : 0); }, 0); };
  X.plural = function (n, um, varios) { return n + ' ' + (n === 1 ? um : varios); };

  /* Mesma regra do servidor: vale até o fim do mês da recarga e até o fim do ano do teste */
  X.vencimento = function (i) {
    var d = [];
    if (i.recarga) d.push(new Date(Number(i.recarga.slice(0, 4)), Number(i.recarga.slice(5)), 0, 23, 59));
    if (i.teste) d.push(new Date(Number(i.teste), 11, 31, 23, 59));
    return d.sort(function (a, b) { return a - b; })[0] || null;
  };
  X.situacao = function (i) {
    var v = X.vencimento(i), h = new Date();
    if (v && v < h) return 'vencido';
    if (!i.recarga) return 'semdata';
    return v - h <= 60 * 864e5 ? 'breve' : 'ok';
  };
  X.SIT = { vencido: 'Vencido', breve: 'Vence em breve', semdata: 'Sem data', ok: 'Em dia' };
  X.selo = function (i) { var s = X.situacao(i); return '<span class="selo ' + s + '">' + X.SIT[s] + '</span>'; };

  /* Desenho do extintor com o rótulo na cor do tipo */
  X.extintor = function (id) {
    var t = X.tipo(id), claro = t.cor === '#FFFFFF', co2 = id === 'CO2';
    return '<svg class="ext" viewBox="0 0 64 100" aria-hidden="true">' +
      (co2 ? '<path d="M27 15H15q-5 0-5 6v18" fill="none" stroke="#26282B" stroke-width="4"/><path d="M7 38h6l4 34H3z" fill="#26282B"/>'
        : '<path d="M27 15H16q-6 0-6 8v34" fill="none" stroke="#26282B" stroke-width="4" stroke-linecap="round"/><path d="M7 55h6v9H7z" fill="#26282B"/>') +
      '<path d="M34 6h22M34 14l20 4" stroke="#26282B" stroke-width="5" stroke-linecap="round"/><path d="M29 8h12v14H29z" fill="#26282B"/>' +
      '<path d="M18 38q0-16 17-16t17 16v54q0 4-4 4H22q-4 0-4-4z" fill="#D21A24"/><path d="M22 40q0-10 6-13v66h-4q-2 0-2-2z" fill="#fff" opacity=".18"/>' +
      '<path d="M18 48h34v30H18z" fill="' + t.cor + '"/><text x="35" y="67.500" text-anchor="middle" font-family="Red Hat Display,Arial,sans-serif" font-weight="800" font-size="' + (t.txt.length > 3 ? 11.500 : 14.500) + '" fill="' + (claro ? '#B5121B' : '#fff') + '">' + t.txt + '</text></svg>';
  };

  X.simbolo = function () { return '<svg class="simb" viewBox="' + LOGO.vb + '" role="img" aria-label="Igreja Mananciais"><path fill="currentColor" d="' + LOGO.d + '"/></svg>'; };
  X.marca = '<span class="marca"><b>MNCS</b><i aria-hidden="true"></i><span>Safe</span></span>';
  X.capa = function (sub) { return '<div class="capa">' + X.simbolo().replace('role="img" aria-label="Igreja Mananciais"', 'aria-hidden="true"') + '<div>' + X.simbolo() + '<h1 aria-label="MNCS Safe">' + X.marca + '</h1><p>Controle de extintores' + (sub ? '<br><b>' + X.esc(sub) + '</b>' : '') + '</p></div></div>'; };
  X.selinho = function () { return '<span class="selo-marca">' + X.simbolo() + '</span>'; };
  var IC = { voltar: '<path d="M15 5l-7 7 7 7"/>', ir: '<path d="M9 5l7 7-7 7"/>', fechar: '<path d="M6 6l12 12M18 6L6 18"/>', camera: '<path d="M4 8h3.2L9 5h6l1.8 3H20a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 4 8z"/><circle cx="12" cy="13.200" r="3.400"/>', certo: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', sair: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h9"/>', atualizar: '<path d="M20 11a8 8 0 1 0-.8 4.500M20 5v6h-6"/>' };
  X.ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; };
  X.icbtn = function (acao, ic, nome) { return '<button class="icbtn" data-a="' + acao + '" aria-label="' + nome + '" title="' + nome + '">' + X.ic(ic) + '</button>'; };
  /* Manômetro: o arco mostra quanto do total está dentro da validade */
  X.ondas = function () { return X.simbolo().replace('role="img" aria-label="Igreja Mananciais"', 'aria-hidden="true"').replace('class="simb"', 'class="simb ondas"'); };
  X.manometro = function (l) {
    var tot = X.soma(l), bons = X.soma(l, function (i) { var s = X.situacao(i); return s === 'ok' || s === 'breve'; }), p = tot ? Math.floor(bons / tot * 100) : 0, arco = 'M35.200 124.800A63.400 63.400 0 1 1 124.800 124.800';
    var riscos = ''; for (var k = 0; k <= 10; k++) { var a = (135 + k * 27) * Math.PI / 180; riscos += '<path d="M' + (80 + 50 * Math.cos(a)).toFixed(1) + ' ' + (80 + 50 * Math.sin(a)).toFixed(1) + 'L' + (80 + 45 * Math.cos(a)).toFixed(1) + ' ' + (80 + 45 * Math.sin(a)).toFixed(1) + '"/>'; }
    return '<div class="mano" role="img" aria-label="' + p + '% dos extintores na validade"><svg viewBox="6 8 148 126" aria-hidden="true"><g class="riscos">' + riscos + '</g><path class="pista" d="' + arco + '"/>' + (p ? '<path class="valor" pathLength="100" d="' + arco + '" style="--p:' + p + '"/>' : '') + '</svg><div><b>' + p + '<small>%</small></b><span>na validade</span></div></div>';
  };
  X.placar = function (l) {
    var q = function (s) { return X.soma(l, function (i) { return X.situacao(i) === s; }); }, sem = q('semdata');
    return '<dl class="placar">' + [['ok', 'Em dia', q('ok')], ['breve', 'A vencer', q('breve')], ['vencido', q('vencido') === 1 ? 'Vencido' : 'Vencidos', q('vencido')]].concat(sem ? [['semdata', 'Sem data', sem]] : []).map(function (x) { return '<div><dd>' + x[2] + '</dd><dt><i class="c-' + x[0] + '"></i>' + x[1] + '</dt></div>'; }).join('') + '</dl>';
  };

  /* ---------- Servidor ---------- */
  X.api = function (action, corpo, ms) {
    if (!C.API_URL) return Promise.reject(Object.assign(new Error('O app ainda não foi ligado à planilha.'), { definitivo: true }));
    var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, ms || 90000);
    // text/plain evita a verificação CORS extra do Apps Script
    return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: action }, corpo)), signal: ctrl.signal })
      .then(function (r) { return r.json(); }, function () { throw new Error('Sem internet no momento.'); })
      .catch(function (e) { throw e.message === 'Sem internet no momento.' ? e : new Error('O servidor demorou a responder. Tente de novo.'); })
      .finally(function () { clearTimeout(t); })
      .then(function (j) {
        if (j.ok) return j;
        throw Object.assign(new Error(j.tentar ? 'O servidor está ocupado. Tente de novo.' : j.erro), { definitivo: !j.tentar });
      });
  };
  X.listaIgrejas = function () {
    if (!C.API_URL) return Promise.reject(new Error('O app ainda não foi ligado à planilha.'));
    return fetch(C.API_URL + '?action=igrejas').then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro); return j.igrejas; });
  };

  /* ---------- Dados guardados no aparelho ---------- */
  var banco;
  function abrir() {
    return banco || (banco = new Promise(function (ok, erro) {
      var r = indexedDB.open('extintores', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('itens', { keyPath: 'id' }); r.result.createObjectStore('kv'); r.result.createObjectStore('fotos'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { banco = null; erro(new Error('Não foi possível guardar os dados neste aparelho. Saia da aba anônima e tente de novo.')); };
    }));
  }
  function op(loja, modo, f) {
    return abrir().then(function (d) { return new Promise(function (ok, erro) {
      var t = d.transaction(loja, modo), r = f(t.objectStore(loja));
      t.oncomplete = function () { ok(r && r.result); };
      t.onerror = t.onabort = function () { erro(new Error('O aparelho está sem espaço para guardar a foto.')); };
    }); });
  }
  X.db = {
    get: function (l, k) { return op(l, 'readonly', function (s) { return s.get(k); }); },
    todos: function (l) { return op(l, 'readonly', function (s) { return s.getAll(); }); },
    por: function (l, v, k) { return op(l, 'readwrite', function (s) { return k === undefined ? s.put(v) : s.put(v, k); }); },
    tirar: function (l, k) { return op(l, 'readwrite', function (s) { return s.delete(k); }); }
  };

  /* Fotos do Drive: baixadas em grupos e guardadas no aparelho */
  X.fotos = async function (ids, pedir, aoAndar) {
    var out = {}, falta = [];
    for (var id of ids.filter(function (v, i, a) { return v && a.indexOf(v) === i; })) {
      var g = await X.db.get('fotos', id).catch(function () {});
      if (g) out[id] = g; else falta.push(id);
    }
    for (var i = 0; i < falta.length; i += 6) {
      if (aoAndar) aoAndar(i, falta.length);
      var r = await pedir(falta.slice(i, i + 6));
      for (var k in r.fotos) if (r.fotos[k]) { out[k] = r.fotos[k]; X.db.por('fotos', r.fotos[k], k).catch(function () {}); }
    }
    return out;
  };

  /* Reduz a foto para subir rápido mesmo com internet fraca */
  X.reduzir = function (arq) {
    return new Promise(function (ok, erro) {
      var u = URL.createObjectURL(arq), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .76));
      };
      im.onerror = function () { URL.revokeObjectURL(u); erro(new Error('Não foi possível abrir essa foto. Tire outra ou escolha uma em JPG.')); };
      im.src = u;
    });
  };

  X.aviso = function (msg, ruim) {
    var t = X.$('#aviso'); t.textContent = msg; t.className = 'aviso ver' + (ruim ? ' ruim' : '');
    clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'aviso'; }, ruim ? 6000 : 3000);
  };
  X.confirmar = function (titulo, texto, sim) {
    return new Promise(function (ok) {
      var d = document.createElement('dialog'); d.className = 'dlg';
      d.innerHTML = '<h2>' + X.esc(titulo) + '</h2><p>' + X.esc(texto) + '</p><div class="lado"><button class="btn claro" value="nao">Voltar</button><button class="btn" value="sim">' + X.esc(sim) + '</button></div>';
      document.body.appendChild(d);
      d.onclick = function (e) { if (e.target.value) d.close(e.target.value); };
      d.onclose = function () { d.remove(); ok(d.returnValue === 'sim'); };
      d.showModal();
    });
  };
  X.baixar = function (blob, nome) {
    var arq = new File([blob], nome, { type: 'application/pdf' });
    if (/Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [arq] })) {
      return navigator.share({ files: [arq], title: nome }).catch(function (e) { if (e.name !== 'AbortError') link(); });
    }
    link();
    function link() { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  };
  if ('serviceWorker' in navigator && /^https/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
