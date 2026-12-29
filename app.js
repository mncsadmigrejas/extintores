/* App das igrejas: entrar, cadastrar cada extintor em 5 passos, concluir e gerar o relatório */
(function () {
  var X = window.X, db = X.db, esc = X.esc, app = X.$('#app');
  var S = { sess: null, itens: [], info: {}, tela: 'entrada', enviando: false, erroEnvio: '' }, D = null, voltar = null;
  var NOMES = { foto: 'Foto', local: 'Local', tipo: 'Tipo', validade: 'Validade', final: 'Quantidade' };

  /* ---------- Telas ---------- */
  function tela(nome, html, aoVoltar) {
    S.tela = nome; voltar = aoVoltar || null;
    app.innerHTML = '<div class="tela t-' + nome + '">' + html + '</div>'; window.scrollTo(0, 0);
    if (voltar && !(history.state && history.state.dentro)) history.pushState({ dentro: 1 }, '');
  }
  window.addEventListener('popstate', function () { if (voltar) { var v = voltar; v(); } });
  function topo(titulo, sub, acao, rotulo) {
    var volta = acao === 'inicio';
    return '<header class="topo">' + (acao === 'sair' ? X.selinho() : volta ? X.icbtn('inicio', 'voltar', 'Voltar') : '') + '<div><h1' + (acao === 'cancelar' ? ' style="font-size:16px"' : '') + '>' + esc(titulo) + '</h1>' + (sub || '') + '</div>' + (acao && !volta ? X.icbtn(acao, acao === 'sair' ? 'sair' : 'fechar', rotulo) : '') + '</header>';
  }
  function btn(a, t, c) { return '<button class="btn ' + (c || '') + '" data-a="' + a + '">' + t + '</button>'; }
  function erro(m) { var e = X.$('#erro'); if (e) { e.textContent = m; e.hidden = false; e.scrollIntoView({ block: 'center' }); } else X.aviso(m, true); }

  function lerLink() {
    var h = new URLSearchParams(location.hash.slice(1)), r = { igreja: h.get('i') || '', codigo: h.get('c') || '' };
    if (location.hash) history.replaceState(null, '', location.pathname);
    return r;
  }

  function entrada(link) {
    link = link || {};
    var fixa = link.igreja && link.codigo, u = S.ult || {};
    tela('entrada', X.capa(fixa ? X.nomeIgreja(link.igreja) : '') +
      '<form class="folha" id="fEntrar" novalidate><h2>Cadastre os extintores da igreja</h2><p class="sub" style="margin-top:6px">Leva cerca de um minuto por extintor.</p>' +
      (fixa ? '' : '<label class="campo"><span>Igreja</span><select class="in" name="igreja"><option value="">Carregando…</option></select></label>' +
        '<label class="campo"><span>Código de acesso</span><input class="in" name="codigo" inputmode="numeric" autocomplete="off" placeholder="3 números" maxlength="8" value="' + esc(link.codigo) + '"></label>') +
      '<label class="campo"><span>Seu nome</span><input class="in" name="por" autocomplete="name" maxlength="60" value="' + esc(u.por) + '"></label>' +
      '<label class="campo"><span>Seu WhatsApp</span><input class="in" name="telefone" type="tel" autocomplete="tel-national" placeholder="(21) 90000-0000" maxlength="20" value="' + esc(u.telefone) + '"></label>' +
      '<p class="erro" id="erro" role="alert" hidden></p><div style="height:20px"></div><button class="btn" type="submit">Começar</button>' +
      (fixa ? '<button type="button" class="txtbtn" data-a="outraIgreja">Não é esta igreja</button>' : '') + '</form>');
    X.$('.tela').classList.add('entrar');
    if (!fixa) X.listaIgrejas().then(function (l) {
      X.$('[name=igreja]').innerHTML = '<option value="">Escolha a igreja</option>' + l.map(function (n) { return '<option' + (n === link.igreja ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
    }).catch(function (e) { var s = X.$('[name=igreja]'); if (s) s.innerHTML = '<option value="">Sem conexão</option>'; erro(e instanceof TypeError ? 'Sem internet. Conecte para entrar pela primeira vez.' : e.message); });
    X.$('#fEntrar').onsubmit = async function (ev) {
      ev.preventDefault();
      var f = ev.target, v = { igreja: fixa ? link.igreja : f.igreja.value, codigo: fixa ? link.codigo : f.codigo.value.trim(), por: f.por.value.trim(), telefone: f.telefone.value.trim() };
      if (!v.igreja) return erro('Escolha a igreja.');
      if (!v.codigo) return erro('Digite o código de acesso.');
      if (v.por.length < 2) return erro('Digite seu nome.');
      if (v.telefone.replace(/\D/g, '').length < 10) return erro('Digite seu WhatsApp com DDD.');
      var b = X.$('[type=submit]'); b.disabled = true; b.textContent = 'Entrando…';
      try {
        var r = await X.api('dados', v);
        S.sess = v; S.ult = v; await db.por('kv', v, 'sess'); await receber(r); inicio();
      } catch (e) { b.disabled = false; b.textContent = 'Começar'; erro(e.message); }
    };
  }

  function linha(i) {
    return '<button class="linha" data-a="abrir" data-id="' + esc(i.id) + '">' + (i.fotoNova ? '<img alt="" src="' + i.fotoNova + '">' : '<span class="mini" data-foto="' + esc(i.foto) + '">' + X.extintor(i.tipo) + '</span>') +
      '<span><b>' + esc(i.local) + '</b><span class="sub" style="display:block">' + (i.detalhe ? esc(i.detalhe) + '<br>' : '') + X.plural(i.quantidade, 'extintor', 'extintores') + ', ' + esc(X.tipo(i.tipo).nome === 'Não sei' ? 'tipo a conferir' : X.tipo(i.tipo).nome) + ' ' + esc(i.capacidade) + '</span>' + X.selo(i) + (i.pend ? '<small>' + (i.erro ? 'não enviado' : 'aguardando envio') + '</small>' : '') + '</span></button>';
  }
  function vivos() { return S.itens.filter(function (i) { return i.pend !== 'excluir'; }).sort(function (a, b) { return a.criado < b.criado ? -1 : 1; }); }
  function pendentes() { return S.itens.filter(function (i) { return i.pend; }).sort(function (a, b) { return a.criado < b.criado ? -1 : 1; }); }

  function inicio() {
    var l = vivos(), p = pendentes(), feito = S.info.andamento === 'Concluído' && !p.length;
    var faixa = p.length ? '<div class="faixa"><b>' + X.plural(p.length, 'cadastro aguardando envio', 'cadastros aguardando envio') + '</b><p>' + (S.erroEnvio ? esc(S.erroEnvio) + ' ' : '') + (S.enviando ? 'Enviando…' : 'Já está guardado no celular e vai sozinho quando houver internet.') + '</p>' + (S.enviando ? '' : '<button class="txtbtn" data-a="enviar">Enviar agora</button>') + '</div>'
      : feito ? '<div class="faixa certo"><b>Levantamento concluído</b><p>Se algum extintor mudar, é só atualizar aqui e concluir de novo.</p></div>' : '';
    tela('inicio', '<section class="heroi' + (l.length ? '' : ' cheio') + (S.jaViu ? '' : ' anima') + '">' + X.ondas() + '<header class="topo">' + X.simbolo() + '<div><h1>' + esc(X.nomeIgreja(S.sess.igreja)) + '</h1><p>' + X.marca + '</p></div>' + X.icbtn('sair', 'sair', 'Sair') + '</header>' + (l.length ? X.manometro(l) : '<div class="vazio"><span class="disco">' + X.extintor('Pó ABC') + '</span><h2>Vá até o primeiro extintor</h2><p>Quando estiver na frente dele, toque no botão abaixo. O app pede uma foto e faz poucas perguntas.</p></div>') + '</section><div class="corpo">' + (l.length ? X.placar(l) : '') + faixa +
      (l.length ? '<h2 class="tit">' + X.plural(X.soma(l), 'extintor', 'extintores') + '</h2><div class="lista">' + l.map(linha).join('') + '</div>'
        : '') +
      '</div><div class="pe">' + btn('novo', X.ic('mais') + (l.length ? 'Cadastrar outro extintor' : 'Cadastrar extintor')) + (l.length ? btn(feito ? 'relatorio' : 'concluir', feito ? 'Baixar relatório em PDF' : 'Já cadastrei todos', 'claro') : '') + '</div>');
    if (l.length) S.jaViu = true;
    fotosDaLista();
  }
  async function fotosDaLista() {
    var ids = vivos().filter(function (i) { return !i.fotoNova; }).map(function (i) { return i.foto; });
    try { pintar(await X.fotos(ids, pedirFotos)); } catch (e) { /* sem internet: fica o desenho */ }
  }
  function pintar(f) { document.querySelectorAll('[data-foto]').forEach(function (m) { var u = f[m.dataset.foto]; if (u) { var im = new Image(); im.alt = ''; im.src = u; m.replaceWith(im); } }); }
  function pedirFotos(ids) { return X.api('fotos', Object.assign({ ids: ids }, S.sess)); }

  /* ---------- Passo a passo ---------- */
  function novoId() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12)); }
  function comecar(base) {
    var i = { id: novoId(), igreja: S.sess.igreja, local: '', detalhe: '', tipo: '', capacidade: '', quantidade: 1, recarga: '', teste: '', condicao: '', obs: '', foto: '', etiqueta: '', criado: new Date().toISOString() };
    if (base) ['tipo', 'capacidade', 'recarga', 'teste'].forEach(function (k) { i[k] = base[k]; });
    D = { item: i, modo: base ? 'parecido' : 'novo', passos: base ? ['foto', 'local', 'final'] : ['foto', 'local', 'tipo', 'validade', 'final'], n: 0, mes: i.recarga.slice(5), ano: i.recarga.slice(0, 4), semRecarga: false, semTeste: false };
    guardar(); passo();
  }
  function guardar() { if (D) db.por('kv', D, 'rascunho').catch(function (e) { X.aviso(e.message, true); }); }
  function largar() { D = null; db.tirar('kv', 'rascunho').catch(function () {}); }

  function inputFoto(campo, texto, camera, classe) {
    return '<label class="btn arq ' + (classe || '') + '">' + texto + '<input type="file" accept="image/*"' + (camera ? ' capture="environment"' : '') + ' data-foto-de="' + campo + '" aria-label="' + esc(texto) + '"></label>';
  }
  function chips(campo, lista, valor, classe) {
    return '<div class="chips ' + (classe || '') + '">' + lista.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<button type="button" class="chip" data-campo="' + campo + '" data-v="' + esc(v) + '" aria-pressed="' + (String(valor) === String(v)) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  }
  function anos(campo, valor) {
    var y = new Date().getFullYear(), l = [], fora = valor && (valor < y - 1 || valor > y + 5);
    for (var a = y - 1; a <= y + 5; a++) l.push([String(a), String(a)]);
    l.push(['outro', fora ? String(valor) : 'Outro']);
    return chips(campo, l, fora ? 'outro' : valor, 'q');
  }

  var TELAS = {
    foto: function (i) {
      var f = i.fotoNova || (D.fotoAtual || '');
      return '<h1>Fotografe o local do extintor</h1><p class="sub">Dê uns passos para trás: a foto deve mostrar o extintor e onde ele fica.</p>' +
        (f ? '<div class="fotobox tem"><img alt="Foto do local" src="' + f + '"></div>' : '<label class="fotobox arq"><span class="mira"></span><span><span class="disparo">' + X.ic('camera') + '</span><b>Toque para abrir a câmera</b></span><input type="file" accept="image/*" capture="environment" data-foto-de="fotoNova" aria-label="Abrir a câmera"></label>') +
        '<div class="lado" style="margin-top:12px">' + (f ? inputFoto('fotoNova', 'Tirar outra', true, 'claro') : '') + inputFoto('fotoNova', f ? 'Galeria' : 'Escolher da galeria', false, 'claro') + '</div>';
    },
    local: function (i) {
      return '<h1>Onde ele fica?</h1>' + chips('local', X.LOCAIS.concat([['outro', 'Outro lugar']]), X.LOCAIS.indexOf(i.local) < 0 && (i.local || D.outroLocal) ? 'outro' : i.local) +
        '<label class="campo" id="cOutro"' + (D.outroLocal || (i.local && X.LOCAIS.indexOf(i.local) < 0) ? '' : ' hidden') + '><span>Qual lugar?</span><input class="in" data-txt="local" maxlength="60" value="' + esc(X.LOCAIS.indexOf(i.local) < 0 ? i.local : '') + '"></label>' +
        '<label class="campo"><span>Detalhe, se ajudar a achar</span><input class="in" data-txt="detalhe" maxlength="120" placeholder="Ex.: 2º andar, ao lado do bebedouro" value="' + esc(i.detalhe) + '"></label>';
    },
    tipo: function (i) {
      var t = i.tipo && X.tipo(i.tipo);
      return '<h1>Olhe o rótulo. Qual é o tipo?</h1><div class="tipos">' + X.TIPOS.map(function (o) { return '<button type="button" class="tipo" data-campo="tipo" data-v="' + esc(o.id) + '" aria-pressed="' + (o.id === i.tipo) + '" style="--c:' + (o.cor === '#FFFFFF' ? '#D0111E' : o.cor) + '">' + X.extintor(o.id) + '<b>' + esc(o.nome) + '</b><span>' + esc(o.dica) + '</span></button>'; }).join('') + '</div>' +
        (t && t.caps.length ? '<div class="bloco" id="cap"><h3>Qual o tamanho?</h3><p class="sub">Está escrito no rótulo, em litros ou quilos.</p>' + chips('capacidade', t.caps.concat([['?', 'Não achei']]), i.capacidade || (D.semCap ? '?' : ''), 'q') + '</div>' : '') +
        (t && t.id === 'Não identificado' ? '<div class="bloco" id="cap">' + blocoEtiqueta(i, 'Fotografe o rótulo de perto') + '</div>' : '');
    },
    validade: function (i) {
      return '<h1>Até quando ele vale?</h1><p class="sub">Procure no selo ou na etiqueta colada no extintor.</p>' +
        '<div class="bloco"><h3>Validade da recarga: mês</h3>' + chips('mes', X.MESES.map(function (m, n) { return [String(n + 1).padStart(2, '0'), m]; }), D.mes, 'q') + '</div>' +
        '<div class="bloco"><h3>Validade da recarga: ano</h3>' + anos('ano', D.ano) + '<div class="chips">' + '<button type="button" class="chip" data-campo="semRecarga" data-v="1" aria-pressed="' + !!D.semRecarga + '">Não achei essa data</button></div></div>' +
        '<div class="bloco"><h3>Teste hidrostático: vale até que ano?</h3><p class="sub">Costuma estar na mesma etiqueta, com um ano mais distante.</p>' + anos('teste', i.teste) + '<div class="chips"><button type="button" class="chip" data-campo="semTeste" data-v="1" aria-pressed="' + !!D.semTeste + '">Não achei essa data</button></div></div>' +
        '<div class="bloco">' + blocoEtiqueta(i, 'Foto da etiqueta') + '<p class="sub" style="margin-top:8px">Se puder, mande: serve para conferir as datas.</p></div>';
    },
    final: function (i) {
      var probs = i.condicao && i.condicao !== 'Tudo certo' ? i.condicao.split(', ') : [], tem = probs.length || D.temProblema;
      return '<h1>Quantos iguais a este ficam aqui?</h1><p class="sub">Conte juntos só os do mesmo tipo e com a mesma validade.</p>' +
        '<div class="qtd"><button type="button" data-a="menos" aria-label="Diminuir">' + X.ic('menos') + '</button><output id="qtd">' + i.quantidade + '</output><button type="button" data-a="mais" aria-label="Aumentar">' + X.ic('mais') + '</button></div>' +
        '<div class="bloco"><h3>Como ele está?</h3>' + chips('estado', [['ok', 'Tudo certo'], ['nao', 'Tem problema']], tem ? 'nao' : i.condicao === 'Tudo certo' ? 'ok' : '') +
        (tem ? '<p class="sub" style="margin-top:14px">Marque o que encontrou:</p><div class="chips">' + X.PROBLEMAS.map(function (p) { return '<button type="button" class="chip" data-campo="problema" data-v="' + esc(p) + '" aria-pressed="' + (probs.indexOf(p) >= 0) + '">' + esc(p) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
        '<label class="campo"><span>Observação (opcional)</span><textarea class="in" data-txt="obs" rows="2" maxlength="300">' + esc(i.obs) + '</textarea></label>';
    }
  };
  function blocoEtiqueta(i, titulo) {
    var f = i.etiquetaNova || D.etiquetaAtual;
    return '<h3>' + titulo + '</h3>' + (f ? '<div class="fotobox tem" style="margin:10px 0;min-height:0"><img alt="Foto da etiqueta" src="' + f + '" style="max-height:30dvh"></div>' : '<div style="height:10px"></div>') + inputFoto('etiquetaNova', f ? 'Trocar foto da etiqueta' : 'Fotografar a etiqueta', true, 'claro');
  }

  function passo(semRolar) {
    var ed = D.modo === 'editar', p = ed ? D.editando : D.passos[D.n], y = window.scrollY, i = D.item;
    tela('passo', topo(ed ? 'Alterar ' + NOMES[p].toLowerCase() : 'Passo ' + (D.n + 1) + ' de ' + D.passos.length, ed ? '' : '<div class="passos">' + D.passos.map(function (_, k) { return '<i class="' + (k <= D.n ? 'f' : '') + '"></i>'; }).join('') + '</div>', 'cancelar', 'Cancelar') +
      '<div class="corpo">' + (D.modo === 'parecido' && D.n === 0 ? '<div class="faixa"><b>' + esc(X.tipo(i.tipo).nome + ' ' + i.capacidade) + '</b><p>Mesmo tipo e mesma validade do anterior.</p></div>' : '') + TELAS[p](i) + '<p class="erro" id="erro" role="alert" hidden></p></div>' +
      '<div class="pe"><div class="lado">' + (ed || D.n === 0 ? '' : '<button class="btn claro redondo" data-a="voltar" aria-label="Voltar">' + X.ic('voltar') + '</button>') + btn('avancar', ed ? 'Salvar alteração' : D.n === D.passos.length - 1 ? 'Salvar extintor' : 'Continuar') + '</div></div>',
      function () { history.pushState({ dentro: 1 }, ''); recuar(); });
    if (semRolar) window.scrollTo(0, y); else X.$('.corpo').classList.add(S.indo === 'volta' ? 'da-esq' : 'da-dir');
    S.indo = '';
  }
  function recuar() {
    if (D.modo === 'editar') { ficha(D.item.id); }
    else if (D.n > 0) { S.indo = 'volta'; D.n--; guardar(); passo(); }
    else cancelar();
  }
  async function cancelar() {
    if (D.modo === 'editar') return ficha(D.item.id);
    if (D.item.fotoNova && !await X.confirmar('Descartar este extintor?', 'O que você preencheu nele será perdido.', 'Descartar')) return;
    largar(); inicio();
  }
  function falta(p) {
    var i = D.item;
    if (p === 'foto' && !i.fotoNova && !i.foto) return 'Tire a foto do local para continuar.';
    if (p === 'local' && !i.local.trim()) return 'Escolha onde o extintor fica.';
    if (p === 'tipo') {
      if (!i.tipo) return 'Escolha o tipo. Se tiver dúvida, toque em “Não sei”.';
      if (i.tipo === 'Não identificado' && !i.etiquetaNova && !i.etiqueta) return 'Fotografe o rótulo para nós identificarmos.';
      if (X.tipo(i.tipo).caps.length && !i.capacidade && !D.semCap) return 'Escolha o tamanho, ou toque em “Não achei”.';
    }
    if (p === 'validade') {
      if (!D.semRecarga && !(D.mes && D.ano)) return 'Escolha o mês e o ano da recarga, ou toque em “Não achei essa data”.';
      if (!D.semTeste && !i.teste) return 'Escolha o ano do teste hidrostático, ou toque em “Não achei essa data”.';
    }
    if (p === 'final' && !i.condicao) return D.temProblema ? 'Marque qual é o problema.' : 'Diga se está tudo certo com ele.';
  }
  async function avancar() {
    var p = D.modo === 'editar' ? D.editando : D.passos[D.n], m = falta(p), i = D.item;
    if (m) return erro(m);
    if (p === 'validade') i.recarga = D.semRecarga ? '' : D.ano + '-' + D.mes;
    if (D.modo !== 'editar' && D.n < D.passos.length - 1) { D.n++; guardar(); return passo(); }
    i.local = i.local.trim(); i.pend = 'salvar'; i.rev = novoId(); delete i.erro;
    try { await db.por('itens', i); } catch (e) { return erro(e.message); }
    S.itens = S.itens.filter(function (x) { return x.id !== i.id; }).concat(i);
    S.info.andamento = 'Em andamento';
    var ed = D.modo === 'editar'; largar(); enviar();
    if (ed) { X.aviso('Alteração salva'); return ficha(i.id); }
    salvo(i);
  }
  function salvo(i) {
    S.ultimo = i.id;
    tela('salvo', X.ondas() + '<div class="corpo fim"><span class="certo-ic">' + X.ic('certo') + '</span><h1>Extintor salvo</h1><p>' + esc(i.local) + (i.detalhe ? ', ' + esc(i.detalhe) : '') + '</p><p style="margin-top:10px">' + X.selo(i) + '</p></div>' +
      '<div class="pe">' + btn('parecido', 'Próximo é igual a este') + '<p class="nota">Mesmo tipo, tamanho e validade</p>' + btn('novo', 'Próximo é diferente', 'claro') + btn('inicio', 'Ver a lista', 'claro') + '</div>', inicio);
  }

  function ficha(id) {
    var i = S.itens.filter(function (x) { return x.id === id; })[0]; if (!i) return inicio();
    D = null; S.aberto = id;
    function l(p, t, v) { return '<button data-a="editar" data-p="' + p + '" aria-label="Alterar ' + t.toLowerCase() + '"><small>' + t + '</small><b>' + v + '</b>' + X.ic('ir') + '</button>'; }
    tela('ficha', '<section class="retrato">' + (i.fotoNova ? '<img alt="Foto do local" src="' + i.fotoNova + '">' : '<span data-foto="' + esc(i.foto) + '">' + X.extintor(i.tipo) + '</span>') + X.icbtn('inicio', 'voltar', 'Voltar') + '<div><h1>' + esc(i.local) + '</h1><p>' + X.plural(i.quantidade, 'extintor', 'extintores') + ', ' + esc(i.tipo + ' ' + i.capacidade) + '</p>' + X.selo(i) + '</div></section><div class="corpo">' + (i.erro ? '<p class="erro">Não enviado: ' + esc(i.erro) + '</p>' : '') +
      '<div class="ficha">' + l('foto', 'Foto', 'Foto do local') + l('local', 'Local', esc(i.local + (i.detalhe ? ', ' + i.detalhe : ''))) + l('tipo', 'Tipo e tamanho', esc(i.tipo + ' ' + i.capacidade)) +
      l('validade', 'Validade da recarga', (i.recarga ? X.mesAno(i.recarga) : 'Não encontrada')) + l('validade', 'Teste hidrostático', i.teste ? 'Até ' + i.teste : 'Não encontrado') +
      l('final', 'Quantidade e condição', X.plural(i.quantidade, 'extintor', 'extintores') + ', ' + esc((i.condicao || 'não informada').toLowerCase())) + '</div><button class="txtbtn" data-a="excluir" style="color:var(--verm)">Apagar este cadastro</button></div>', inicio);
    X.fotos([i.fotoNova ? '' : i.foto], pedirFotos).then(pintar).catch(function () {});
  }
  async function editar(p) {
    var i = Object.assign({}, S.itens.filter(function (x) { return x.id === S.aberto; })[0]);
    D = { item: i, modo: 'editar', editando: p, passos: [p], n: 0, mes: i.recarga.slice(5), ano: i.recarga.slice(0, 4), semRecarga: !i.recarga, semTeste: !i.teste, semCap: !i.capacidade };
    passo();
    var f = await X.fotos([i.fotoNova ? '' : i.foto, i.etiquetaNova ? '' : i.etiqueta], pedirFotos).catch(function () { return {}; });
    if (D && D.item === i && S.tela === 'passo') { D.fotoAtual = f[i.foto]; D.etiquetaAtual = f[i.etiqueta]; if (p !== 'local' && p !== 'final') passo(true); }
  }

  /* ---------- Concluir e relatório ---------- */
  function concluir() {
    var l = vivos(), t = {}; l.forEach(function (i) { var k = (i.tipo === 'Não identificado' ? 'Tipo a conferir' : i.tipo) + ' ' + i.capacidade; t[k] = (t[k] || 0) + Number(i.quantidade); });
    tela('concluir', topo('Conferir e concluir', '', 'inicio', 'Voltar') + '<div class="corpo"><h1>São ' + X.soma(l) + ' extintores na igreja toda?</h1><p class="sub">Lembre dos que ficam em depósito, cozinha, andar de cima e área externa.</p><table class="conta"><tbody>' +
      Object.keys(t).sort().map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + t[k] + '</td></tr>'; }).join('') + '<tr><td><b>Total</b></td><td>' + X.soma(l) + '</td></tr></tbody></table><p class="erro" id="erro" role="alert" hidden></p></div>' +
      '<div class="pe">' + btn('fechar', 'Sim, concluir') + btn('novo', 'Falta cadastrar', 'claro') + '</div>', inicio);
    if (X.soma(l) === 1) X.$('.corpo h1').textContent = 'É só 1 extintor na igreja toda?';
  }
  async function fechar() {
    var b = X.$('[data-a=fechar]'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      await enviar();
      if (pendentes().length) throw new Error('Ainda há cadastros sem enviar. ' + (S.erroEnvio || 'Conecte à internet e tente de novo.'));
      var r = await X.api('concluir', S.sess); S.info = r.info; guardarInfo();
    } catch (e) { if (S.tela === 'concluir') { b.disabled = false; b.textContent = 'Sim, concluir'; } return erro(e.message); }
    tela('fim', X.ondas() + '<div class="corpo fim"><span class="certo-ic">' + X.ic('certo') + '</span><h1>Levantamento concluído</h1><p>A administração já recebeu os dados de ' + esc(X.nomeIgreja(S.sess.igreja)) + '. Obrigado!</p></div><div class="pe">' + btn('relatorio', 'Baixar relatório em PDF') + btn('inicio', 'Ver a lista', 'claro') + '</div>', inicio);
    montar().then(function (r) { return X.api('relatorio', Object.assign({ pdf: r.base64() }, S.sess), 180000); }).catch(function () { /* a administração também pode gerar pelo painel */ });
  }
  function jspdf() { return window.jspdf ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('Sem internet para montar o relatório.')); }; document.head.appendChild(s); }); }
  var pronto = null;
  async function montar(andar) {
    var l = vivos(), marca = JSON.stringify([S.info, l.map(function (i) { return [i.id, i.atualizado, i.rev, i.foto]; })]);
    if (pronto && pronto.marca === marca) return pronto.p;
    var p = (async function () {
      await jspdf();
      var f = await X.fotos([].concat.apply([], l.map(function (i) { return [i.fotoNova ? '' : i.foto, i.etiquetaNova ? '' : i.etiqueta]; })), pedirFotos, andar);
      return gerarRelatorio({ nome: S.sess.igreja, responsavel: S.info.responsavel || S.sess.por, telefone: S.info.telefone || S.sess.telefone, concluidoEm: S.info.concluidoEm }, l, f);
    })();
    pronto = { marca: marca, p: p }; p.catch(function () { pronto = null; });
    return p;
  }
  async function relatorio(b) {
    var t = b.textContent; b.disabled = true; b.textContent = 'Montando o relatório…';
    try { var r = await montar(); b.disabled = false; b.textContent = t; await X.baixar(r.blob, r.nome); }
    catch (e) { b.disabled = false; b.textContent = t; X.aviso(e.name === 'NotAllowedError' ? 'Relatório pronto. Toque de novo para baixar.' : e.message, true); }
  }

  /* ---------- Envio ---------- */
  function guardarInfo() { db.por('kv', S.info, 'info').catch(function () {}); }
  async function receber(r) {
    var novo = {}; r.itens.forEach(function (i) { novo[i.id] = i; });
    var loc = (await db.todos('itens')).filter(function (i) { return i.igreja === S.sess.igreja; });
    for (var i of loc) { if (i.pend) novo[i.id] = i; else if (!novo[i.id]) await db.tirar('itens', i.id); }
    for (var k in novo) if (!novo[k].pend) await db.por('itens', novo[k]);
    S.itens = Object.keys(novo).map(function (k) { return novo[k]; });
    S.info = r.info; if (pendentes().length) S.info.andamento = 'Em andamento'; guardarInfo();
  }
  var rodando = null;
  function enviar() { return rodando || (rodando = enviar_().finally(function () { rodando = null; S.enviando = false; if (S.tela === 'inicio') inicio(); if (pendentes().some(function (i) { return !i.erro; }) && navigator.onLine) agendar(); })); }
  var espera; function agendar() { clearTimeout(espera); espera = setTimeout(enviar, 20000); }
  async function enviar_() {
    if (!S.sess) return;
    S.enviando = true; S.erroEnvio = ''; if (S.tela === 'inicio' && pendentes().length) inicio();
    var tentei = {}, i;
    while ((i = pendentes().filter(function (x) { return tentei[x.id] !== x.rev; })[0])) {
      tentei[i.id] = i.rev;
      try {
        if (i.pend === 'excluir') { await X.api('excluir', Object.assign({ id: i.id }, S.sess)); await db.tirar('itens', i.id); S.itens = S.itens.filter(function (x) { return x.id !== i.id; }); continue; }
        var limpo = Object.assign({}, i); ['fotoNova', 'etiquetaNova', 'pend', 'rev', 'erro'].forEach(function (k) { delete limpo[k]; });
        var r = await X.api('salvar', Object.assign({ item: limpo, foto: i.fotoNova, etiqueta: i.etiquetaNova }, S.sess), 120000);
        if (i.fotoNova) db.por('fotos', i.fotoNova, r.item.foto).catch(function () {});
        if (i.etiquetaNova) db.por('fotos', i.etiquetaNova, r.item.etiqueta).catch(function () {});
        var agora = S.itens.filter(function (x) { return x.id === i.id; })[0], final = r.item;
        if (agora && agora.rev !== i.rev) { // mudou enquanto enviava: guarda a versão nova e envia de novo
          final = Object.assign({}, agora, { foto: r.item.foto, etiqueta: r.item.etiqueta });
          if (final.fotoNova === i.fotoNova) delete final.fotoNova; if (final.etiquetaNova === i.etiquetaNova) delete final.etiquetaNova;
        }
        await db.por('itens', final); S.itens = S.itens.filter(function (x) { return x.id !== i.id; }).concat(final);
      } catch (e) {
        S.erroEnvio = e.message;
        if (!e.definitivo) return;
        i.erro = e.message; await db.por('itens', i).catch(function () {});
        if (/Código|desativada|tentativas/.test(e.message)) return;
      }
    }
  }
  async function sincronizar() {
    await enviar(); if (pendentes().length) return;
    try { var r = await X.api('dados', S.sess); if (!rodando) { await receber(r); if (S.tela === 'inicio') inicio(); } }
    catch (e) { if (/Código/.test(e.message)) { X.aviso('O código de acesso mudou. Peça o link novo à administração.', true); } }
  }

  /* ---------- Toques ---------- */
  var ACOES = {
    novo: function () { comecar(); }, parecido: function () { comecar(S.itens.filter(function (i) { return i.id === S.ultimo; })[0]); },
    inicio: inicio, voltar: function () { recuar(); }, cancelar: function () { cancelar(); }, avancar: avancar, concluir: concluir, fechar: fechar,
    enviar: function () { sincronizar(); }, relatorio: function (b) { relatorio(b); }, abrir: function (b) { ficha(b.dataset.id); }, editar: function (b) { editar(b.dataset.p); }, outraIgreja: function () { entrada({}); },
    mais: function () { D.item.quantidade = Math.min(200, D.item.quantidade + 1); X.$('#qtd').textContent = D.item.quantidade; guardar(); },
    menos: function () { D.item.quantidade = Math.max(1, D.item.quantidade - 1); X.$('#qtd').textContent = D.item.quantidade; guardar(); },
    excluir: async function () {
      var i = S.itens.filter(function (x) { return x.id === S.aberto; })[0];
      if (!await X.confirmar('Apagar este cadastro?', i.local + (i.detalhe ? ', ' + i.detalhe : ''), 'Apagar')) return;
      i.pend = 'excluir'; i.rev = novoId(); await db.por('itens', i); inicio(); enviar();
    },
    sair: async function () {
      if (pendentes().length) return X.aviso('Espere o envio terminar antes de sair.', true);
      if (!await X.confirmar('Sair desta igreja?', 'Os dados já enviados continuam salvos.', 'Sair')) return;
      await db.tirar('kv', 'sess'); S.sess = null; S.itens = []; entrada({});
    }
  };
  app.addEventListener('click', async function (ev) {
    var b = ev.target.closest('[data-a]');
    if (b) { try { await ACOES[b.dataset.a](b); } catch (e) { X.aviso(e.message, true); } return; }
    b = ev.target.closest('[data-campo]'); if (!b || !D) return;
    var c = b.dataset.campo, v = b.dataset.v, i = D.item, antes = i.tipo;
    if (v === 'outro' && c !== 'local') {
      v = (prompt('Digite o ano com 4 números') || '').trim(); if (!v) return;
      if (!/^20\d\d$/.test(v)) return X.aviso('Digite o ano com 4 números, como 2024.', true);
    }
    if (c === 'local') { D.outroLocal = v === 'outro'; i.local = v === 'outro' ? '' : v; }
    if (c === 'tipo') { if (i.tipo !== v) { i.tipo = v; i.capacidade = X.tipo(v).caps.length === 1 ? X.tipo(v).caps[0] : ''; D.semCap = false; } }
    if (c === 'capacidade') { D.semCap = v === '?'; i.capacidade = v === '?' ? '' : v; }
    if (c === 'mes' || c === 'ano') { D[c] = v; D.semRecarga = false; }
    if (c === 'semRecarga') { D.semRecarga = !D.semRecarga; if (D.semRecarga) D.mes = D.ano = ''; }
    if (c === 'teste') { i.teste = Number(v); D.semTeste = false; }
    if (c === 'semTeste') { D.semTeste = !D.semTeste; if (D.semTeste) i.teste = ''; }
    if (c === 'estado') { D.temProblema = v === 'nao'; i.condicao = v === 'ok' ? 'Tudo certo' : ''; }
    if (c === 'problema') { var l = i.condicao && i.condicao !== 'Tudo certo' ? i.condicao.split(', ') : []; i.condicao = (l.indexOf(v) < 0 ? l.concat(v) : l.filter(function (x) { return x !== v; })).join(', '); D.temProblema = true; }
    guardar(); passo(true);
    if (c === 'local' && D.outroLocal) X.$('[data-txt=local]').focus();
    if (c === 'tipo' && antes !== v && X.$('#cap')) X.$('#cap').scrollIntoView({ block: 'end', behavior: 'smooth' });
  });
  app.addEventListener('input', function (e) { var k = e.target.dataset.txt; if (k && D) { D.item[k] = e.target.value; clearTimeout(S.t); S.t = setTimeout(guardar, 100); } });
  app.addEventListener('change', async function (e) {
    var k = e.target.dataset.fotoDe, a = e.target.files && e.target.files[0]; if (!k || !a || !D) return;
    X.aviso('Preparando a foto…');
    try { D.item[k] = await X.reduzir(a); guardar(); passo(k === 'etiquetaNova'); X.$('#aviso').className = 'aviso'; } catch (x) { X.aviso(x.message, true); }
  });
  window.addEventListener('online', function () { if (S.sess) sincronizar(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.sess && pendentes().length) enviar(); });

  async function iniciar() {
    var link = lerLink();
    try { S.sess = await db.get('kv', 'sess') || null; S.info = await db.get('kv', 'info') || {}; } catch (e) { entrada(link); return X.aviso(e.message, true); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    if (S.sess) {
      S.ult = S.sess; S.itens = (await db.todos('itens')).filter(function (i) { return i.igreja === S.sess.igreja; });
      if (link.codigo && link.igreja === S.sess.igreja) { S.sess.codigo = link.codigo; S.itens.forEach(function (i) { delete i.erro; }); await db.por('kv', S.sess, 'sess'); }
      else if (link.igreja && link.igreja !== S.sess.igreja) { if (pendentes().length) X.aviso('Há cadastros de ' + S.sess.igreja + ' aguardando envio. Termine antes de abrir outra igreja.', true); else { S.sess = null; S.itens = []; return entrada(link); } }
      D = await db.get('kv', 'rascunho') || null;
      if (D && D.modo !== 'editar' && D.item.igreja === S.sess.igreja) passo(); else { D = null; inicio(); }
      sincronizar();
    } else entrada(link);
  }
  window.addEventListener('hashchange', function () { if (location.hash.length > 1) iniciar(); });
  iniciar();
})();
