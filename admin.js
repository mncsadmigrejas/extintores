/* Painel da administração: andamento por igreja, vencimentos, relatórios e links de acesso */
(function () {
  var X = window.X, jaViu = false, esc = X.esc, app = X.$('#app'), senha = '', P = null, aba = 'igrejas', aberta = '';
  try { senha = sessionStorage.getItem('ext_senha') || ''; } catch (e) {}

  function login(m) {
    app.innerHTML = '<div class="tela entrar">' + X.capa('Painel da administração') + '<form class="folha" id="f"><label class="campo"><span>Senha do administrador</span><input class="in" type="password" name="s" autocomplete="current-password"></label><p class="sub" style="margin-top:8px">Fica na aba Config da planilha.</p><p class="erro" role="alert">' + esc(m) + '</p><div style="height:14px"></div><button class="btn">Entrar</button></form></div>';
    X.$('#f').onsubmit = function (e) { e.preventDefault(); senha = e.target.s.value.trim(); X.$('#f .btn').disabled = true; X.$('#f .btn').textContent = 'Entrando…'; carregar(); };
  }
  async function carregar() {
    try { P = await X.api('adminPainel', { senha: senha }); try { sessionStorage.setItem('ext_senha', senha); } catch (e) {} desenhar(); }
    catch (e) { if (P) X.aviso(e.message, true); else login(e.message); }
  }
  function de(n) { return P.itens.filter(function (i) { return i.igreja === n; }).sort(function (a, b) { return a.criado < b.criado ? -1 : 1; }); }
  function conta(l, s) { return X.soma(l, function (i) { return X.situacao(i) === s; }); }
  function link(i) { return location.href.replace(/[^\/]*([?#].*)?$/, '') + '#i=' + encodeURIComponent(i.nome) + '&c=' + encodeURIComponent(i.codigo); }
  function mensagem(i) {
    return 'Olá, equipe da ' + X.nomeIgreja(i.nome) + '! Estamos fazendo o levantamento dos extintores de todas as igrejas, para cuidar da segurança e não deixar nenhum vencer.\n\nPrecisamos que alguém da equipe caminhe pela igreja com o celular e cadastre cada extintor no app MNCS | Safe, neste link:\n' + link(i) + '\n\nO app pede uma foto do local e as datas da etiqueta. Leva cerca de um minuto por extintor. No fim, toque em "Já cadastrei todos".\n\nEste link é só da ' + X.nomeIgreja(i.nome) + '. Obrigado!';
  }
  function n(v, r, c) { return '<td class="n ' + (v ? c || '' : 'zero') + '" data-r="' + r + '">' + v + '</td>'; }

  function desenhar() {
    var at = P.igrejas.filter(function (i) { return i.ativa; }), it = P.itens, feitas = at.filter(function (i) { return i.andamento === 'Concluído'; }).length;
    var h = '<header class="topo largo">' + X.selinho() + '<div><h1 aria-label="MNCS Safe">' + X.marca + '</h1><p>Controle de extintores</p></div>' + X.icbtn('atualizar', 'atualizar', 'Atualizar') + '</header><div class="painel">';
    if (aberta) h += detalhe(at.filter(function (i) { return i.nome === aberta; })[0]);
    else {
      var andando = at.filter(function (i) { return i.andamento === 'Em andamento'; }).length;
      h += '<section class="heroi largo' + (jaViu ? '' : ' anima') + '">' + X.ondas() + X.manometro(it) + '<div class="avanco"><div><b>' + feitas + ' de ' + at.length + '</b>igrejas concluídas' + (andando ? ', ' + andando + ' em andamento' : '') + '</div><div class="trilho">' + at.map(function (_, k) { return '<i class="' + (k < feitas ? 'f' : k < feitas + andando ? 'a' : '') + '"></i>'; }).join('') + '</div><p>' + X.plural(X.soma(it), 'extintor cadastrado', 'extintores cadastrados') + '</p></div></section>' + X.placar(it) +
        '<div class="abas" role="tablist">' + [['igrejas', 'Igrejas'], ['atencao', 'Precisam de atenção'], ['mais', 'Planilha e acessos']].map(function (a) { return '<button role="tab" data-a="aba" data-v="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' + { igrejas: igrejas, atencao: atencao, mais: mais }[aba](at);
    }
    app.innerHTML = h + '</div>'; jaViu = true; if (aberta) fotos();
  }
  function igrejas(at) {
    return '<div class="tab"><table><thead><tr><th>Igreja</th><th>Andamento</th><th class="n">Extintores</th><th class="n">Vencidos</th><th class="n">Vencem em 60 dias</th><th></th></tr></thead><tbody>' + at.map(function (i) {
      var l = de(i.nome);
      return '<tr><td><b>' + esc(i.nome) + '</b>' + (i.responsavel ? '<br><span class="sub">' + esc(i.responsavel) + '</span>' : '') + '</td><td><span class="selo ' + ({ 'Concluído': 'ok', 'Em andamento': 'breve' }[i.andamento] || 'semdata') + '">' + esc(i.andamento) + '</span></td>' + n(X.soma(l), 'Extintores') + n(conta(l, 'vencido'), 'Vencidos', 'verm') + n(conta(l, 'breve'), 'Vencem em 60 dias') +
        '<td class="acoes"><button class="btn claro peq" data-a="convite" data-i="' + esc(i.nome) + '">Enviar link</button><button class="btn claro peq" data-a="ver" data-i="' + esc(i.nome) + '"' + (l.length ? '' : ' hidden') + '>Ver</button></td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function atencao() {
    var l = P.itens.filter(function (i) { return X.situacao(i) !== 'ok' || (i.condicao && i.condicao !== 'Tudo certo') || i.tipo === 'Não identificado'; }).sort(function (a, b) { return (X.vencimento(a) || 9e15) - (X.vencimento(b) || 9e15); });
    if (!l.length) return '<p>Nenhum extintor vencido, perto de vencer ou com problema.</p>';
    return '<div class="tab"><table><thead><tr><th>Igreja</th><th>Local</th><th>Tipo</th><th class="n">Qtd.</th><th>Recarga</th><th>Situação</th><th>Condição</th></tr></thead><tbody>' + l.map(function (i) {
      return '<tr><td><button class="txtbtn" data-a="ver" data-i="' + esc(i.igreja) + '">' + esc(i.igreja) + '</button></td><td>' + esc(i.local + (i.detalhe ? ', ' + i.detalhe : '')) + '</td><td>' + esc(i.tipo + ' ' + i.capacidade) + '</td><td class="n" data-r="Qtd.">' + i.quantidade + '</td><td data-r="Recarga">' + (i.recarga ? i.recarga.slice(5) + '/' + i.recarga.slice(0, 4) : 'sem data') + '</td><td>' + X.selo(i) + '</td><td>' + esc(i.condicao) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function mais(at) {
    return '<div class="barra-det"><a class="btn peq" href="' + esc(P.planilha) + '" target="_blank" rel="noopener">Abrir a planilha</a><a class="btn claro peq" href="' + esc(P.pasta) + '" target="_blank" rel="noopener">Abrir a pasta de fotos</a></div>' +
      '<form id="nova" class="barra-det" style="margin:18px 0"><input class="in" name="nome" placeholder="Nome da igreja nova" aria-label="Nome da igreja nova" maxlength="60" style="flex:1 1 240px"><button class="btn claro peq" style="min-height:54px">Adicionar igreja</button></form>' +
      '<div class="tab"><table><thead><tr><th>Igreja</th><th>Código</th><th></th></tr></thead><tbody>' + at.map(function (i) { return '<tr><td><b>' + esc(i.nome) + '</b></td><td class="cod">' + esc(i.codigo) + '</td><td class="acoes"><button class="btn claro peq" data-a="codigo" data-i="' + esc(i.nome) + '">Trocar código</button></td></tr>'; }).join('') + '</tbody></table></div><p class="sub" style="margin-top:12px">Para tirar uma igreja do app, troque SIM por NÃO na coluna Ativa da aba Igrejas.</p>';
  }
  function detalhe(i) {
    var l = de(i.nome);
    return '<div class="barra-det">' + X.icbtn('lista', 'voltar', 'Voltar para as igrejas') + '<h2>' + esc(X.nomeIgreja(i.nome)) + '</h2><button class="btn peq" data-a="pdf" data-i="' + esc(i.nome) + '">Baixar relatório em PDF</button><button class="btn claro peq" data-a="corrigir" data-i="' + esc(i.nome) + '">Corrigir no app</button></div>' +
      '<p>' + X.plural(X.soma(l), 'extintor', 'extintores') + '. ' + esc(i.andamento) + (i.concluidoEm ? ' em ' + X.dataBR(i.concluidoEm) : '') + '.' + (i.responsavel ? ' ' + esc(i.responsavel) + ', ' + esc(i.telefone) + '.' : '') + '</p><div class="det">' + l.map(function (x, k) {
        return '<div class="linha"><span class="mini" data-foto="' + esc(x.foto) + '">' + X.extintor(x.tipo) + '</span><span><b>' + (k + 1) + '. ' + esc(x.local) + '</b><span class="sub" style="display:block">' + (x.detalhe ? esc(x.detalhe) + '<br>' : '') + X.plural(x.quantidade, 'extintor', 'extintores') + ', ' + esc(x.tipo + ' ' + x.capacidade) + '<br>Recarga: ' + (x.recarga ? X.mesAno(x.recarga) : 'sem data') + '<br>Teste: ' + (x.teste || 'sem data') + (x.condicao ? '<br>' + esc(x.condicao) : '') + (x.obs ? '<br>' + esc(x.obs) : '') + '</span>' + X.selo(x) + '</span></div>';
      }).join('') + '</div>';
  }
  function pedir(ids) { return X.api('adminFotos', { senha: senha, ids: ids }); }
  async function fotos() {
    try { var f = await X.fotos(de(aberta).map(function (i) { return i.foto; }), pedir); document.querySelectorAll('[data-foto]').forEach(function (m) { var u = f[m.dataset.foto]; if (u) { var im = new Image(); im.alt = ''; im.src = u; m.replaceWith(im); } }); } catch (e) { X.aviso(e.message, true); }
  }
  function jspdf() { return window.jspdf ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  var A = {
    atualizar: carregar, aba: function (b) { aba = b.dataset.v; desenhar(); }, ver: function (b) { aberta = b.dataset.i; desenhar(); window.scrollTo(0, 0); }, lista: function () { aberta = ''; desenhar(); },
    corrigir: function (b) { window.open(link(achar(b.dataset.i)), '_blank'); },
    pdf: async function (b) {
      var i = achar(b.dataset.i), l = de(i.nome), t = b.textContent; b.disabled = true;
      try {
        await jspdf();
        var f = await X.fotos([].concat.apply([], l.map(function (x) { return [x.foto, x.etiqueta]; })), pedir, function (a, z) { b.textContent = 'Baixando fotos: ' + a + ' de ' + z; });
        b.textContent = 'Montando…'; var r = gerarRelatorio(i, l, f); await X.baixar(r.blob, r.nome);
        await X.api('adminRelatorio', { senha: senha, igreja: i.nome, pdf: r.base64() }, 180000); X.aviso('Relatório salvo também na pasta do Drive');
      } finally { b.disabled = false; b.textContent = t; }
    },
    convite: function (b) {
      var i = achar(b.dataset.i), d = document.createElement('dialog'); d.className = 'dlg'; d.style.width = 'min(560px, calc(100vw - 32px))';
      d.innerHTML = '<h2>Link da ' + esc(X.nomeIgreja(i.nome)) + '</h2><p class="sub">Você escolhe o contato no WhatsApp.</p><textarea class="in" rows="11" aria-label="Mensagem" style="font-size:16px">' + esc(mensagem(i)) + '</textarea><div class="lado" style="margin-top:14px"><button class="btn claro" data-x="copiar">Copiar</button><button class="btn" data-x="zap">Abrir WhatsApp</button></div><button class="txtbtn" data-x="fechar">Fechar</button>';
      document.body.appendChild(d); d.showModal(); d.onclose = function () { d.remove(); };
      d.onclick = function (e) { var a = e.target.dataset.x, m = X.$('textarea', d).value; if (a === 'copiar') navigator.clipboard.writeText(m).then(function () { e.target.textContent = 'Copiado'; }); if (a === 'zap') window.open('https://wa.me/?text=' + encodeURIComponent(m), '_blank'); if (a === 'fechar') d.close(); };
    },
    codigo: async function (b) {
      var novo = await pedirCodigo(b.dataset.i); if (!novo) return;
      await X.api('adminNovoCodigo', { senha: senha, igreja: b.dataset.i, codigo: novo }); X.aviso('Código trocado. Envie o link novo.'); carregar();
    }
  };
  function pedirCodigo(nome) {
    return new Promise(function (ok) {
      var d = document.createElement('dialog'); d.className = 'dlg';
      d.innerHTML = '<form method="dialog"><h2>Novo código de ' + esc(nome) + '</h2><p>O link enviado antes deixa de funcionar.</p><input class="in" inputmode="numeric" pattern="[0-9]{3}" maxlength="3" required placeholder="3 números" aria-label="Novo código" title="Digite 3 números"><div class="lado"><button class="btn claro" type="button">Voltar</button><button class="btn">Trocar código</button></div></form>';
      document.body.appendChild(d); X.$('.claro', d).onclick = function () { d.close(''); };
      X.$('form', d).onsubmit = function (e) { e.preventDefault(); d.close(X.$('input', d).value); };
      d.onclose = function () { d.remove(); ok(d.returnValue); }; d.showModal();
    });
  }
  function achar(nome) { return P.igrejas.filter(function (i) { return i.nome === nome; })[0]; }
  app.addEventListener('click', async function (e) { var b = e.target.closest('[data-a]'); if (b) try { await A[b.dataset.a](b); } catch (x) { X.aviso(x.message || 'Não deu certo. Tente de novo.', true); } });
  app.addEventListener('submit', async function (e) { if (e.target.id !== 'nova') return; e.preventDefault(); try { await X.api('adminNovaIgreja', { senha: senha, nome: e.target.nome.value }); X.aviso('Igreja adicionada'); carregar(); } catch (x) { X.aviso(x.message, true); } });
  if (senha) carregar(); else login('');
})();
