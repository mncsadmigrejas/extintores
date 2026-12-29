/* Relatório em PDF, no modelo do levantamento da Barra: foto à esquerda, dados à direita, 4 por página */
window.gerarRelatorio = function (info, itens, fotos) {
  var X = window.X, doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  var E = 20, D = 190, total = X.soma(itens);
  var COR = { vencido: [181, 18, 27], breve: [150, 95, 0], semdata: [95, 101, 108], ok: [18, 110, 62] };
  // As fontes padrão do PDF não têm emojis nem símbolos fora do português
  function limpo(s) { return String(s == null ? '' : s).replace(/₂/g, '2').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^\u0020-\u00ff]/g, ''); }
  function t(s, x, y, o) { doc.text(limpo(s), x, y, o || {}); }
  function f(n, tam, cor) { doc.setFont('helvetica', n); doc.setFontSize(tam); doc.setTextColor.apply(doc, cor || [25, 26, 28]); }
  function cabe(s, larg) { s = limpo(s); if (doc.getTextWidth(s) <= larg) return s; while (s && doc.getTextWidth(s + '...') > larg) s = s.slice(0, -1); return s + '...'; }

  function cabecalho() {
    doc.addImage(LOGO.simboloPDF, 'PNG', E, 11, 16, 16 / LOGO.razaoSimbolo, 'simb', 'FAST');
    var e = [['Igreja:', X.nomeIgreja(info.nome)], ['Contato:', info.responsavel || '-'], ['Telefone:', info.telefone || '-']];
    var d = [['Relatório:', 'Extintores de incêndio'], ['Data:', X.dataBR(info.concluidoEm)], ['Extintores:', total + ' em ' + X.plural(itens.length, 'ponto', 'pontos')]];
    e.forEach(function (l, i) { f('bold', 10); t(l[0], E + 22, 14 + i * 5); f('normal', 10); t(cabe(l[1], 46), E + 41, 14 + i * 5); });
    d.forEach(function (l, i) { f('bold', 10); t(l[0], 113, 14 + i * 5); f('normal', 10); t(l[1], 137, 14 + i * 5); });
    doc.setDrawColor(25, 26, 28); doc.setLineWidth(.4); doc.line(E, 28, D, 28);
  }

  // Resumo
  cabecalho();
  f('bold', 18); t(X.nomeIgreja(info.nome).toUpperCase(), E, 42);
  var y = 54, sit = {}, tipos = {};
  itens.forEach(function (i) { var q = Number(i.quantidade) || 1, s = X.situacao(i); sit[s] = (sit[s] || 0) + q; var k = (i.tipo === 'Não identificado' ? 'Tipo não identificado' : i.tipo) + (i.capacidade ? ' ' + i.capacidade : ''); (tipos[k] = tipos[k] || { q: 0, v: 0, b: 0 }); tipos[k].q += q; if (s === 'vencido') tipos[k].v += q; if (s === 'breve') tipos[k].b += q; });
  ['ok', 'breve', 'vencido', 'semdata'].forEach(function (s, n) {
    var x = E + n * 42.5; f('bold', 20, COR[s]); t(sit[s] || 0, x, y); f('normal', 10); t({ ok: 'em dia', breve: 'vencem em 60 dias', vencido: 'vencidos', semdata: 'sem data' }[s], x, y + 6);
  });
  y += 20;
  f('bold', 10); t('Tipo e capacidade', E, y); t('Quantidade', 120, y, { align: 'right' }); t('Vencidos', 150, y, { align: 'right' }); t('Vencem em 60 dias', D, y, { align: 'right' });
  doc.line(E, y + 2, D, y + 2); y += 8;
  Object.keys(tipos).sort().forEach(function (k) { f('normal', 10); t(k, E, y); t(tipos[k].q, 120, y, { align: 'right' }); t(tipos[k].v, 150, y, { align: 'right' }); t(tipos[k].b, D, y, { align: 'right' }); y += 6.5; });
  doc.line(E, y - 3.5, D, y - 3.5); f('bold', 10); t('Total', E, y + 1.5); t(total, 120, y + 1.5, { align: 'right' }); t(sit.vencido || 0, 150, y + 1.5, { align: 'right' }); t(sit.breve || 0, D, y + 1.5, { align: 'right' });
  y += 16;
  var at = itens.map(function (i, n) { return [i, n + 1]; }).filter(function (p) { return X.situacao(p[0]) !== 'ok' || (p[0].condicao && p[0].condicao !== 'Tudo certo'); });
  if (at.length) {
    f('bold', 12); t('Precisam de atenção', E, y); y += 7;
    at.forEach(function (p) {
      if (y > 268) { doc.addPage(); cabecalho(); y = 38; }
      var i = p[0], s = X.situacao(i), m = [];
      if (s !== 'ok') m.push(X.SIT[s].toLowerCase() + (i.recarga ? ' (recarga ' + i.recarga.slice(5) + '/' + i.recarga.slice(0, 4) + ')' : ''));
      if (i.condicao && i.condicao !== 'Tudo certo') m.push(i.condicao.toLowerCase());
      f('bold', 10); t('(' + p[1] + ')', E, y); f('normal', 10); t(cabe(i.local + (i.detalhe ? ', ' + i.detalhe : ''), 72), E + 11, y); f('normal', 10, COR[s]); t(cabe(m.join('; '), 82), 106, y); y += 6;
    });
  }

  // Itens
  itens.forEach(function (i, n) {
    if (n % 4 === 0) { doc.addPage(); cabecalho(); }
    var y0 = 32 + (n % 4) * 60, x = 66, s = X.situacao(i), foto = fotos[i.foto] || i.fotoNova;
    f('normal', 10); t('(' + (n + 1) + ')', E - 2, y0 + 4, { align: 'right' });
    function por(img, px, w, h) {
      try { var p = doc.getImageProperties(img), k = Math.min(w / p.width, h / p.height), a = p.width * k, b = p.height * k; doc.addImage(img, 'JPEG', px, y0, a, b, undefined, 'FAST'); return true; } catch (e) { return false; }
    }
    if (!foto || !por(foto, E, 42, 56)) { doc.setDrawColor(190); doc.rect(E, y0, 42, 56); f('normal', 9, [110, 110, 110]); t('Foto não disponível', E + 21, y0 + 29, { align: 'center' }); }
    var et = fotos[i.etiqueta] || i.etiquetaNova; if (et) por(et, 160, 30, 40);
    var L = et ? 90 : 122, yy = y0 + 4;
    f('bold', 12); t(cabe(i.local, L), x, yy); yy += 5.5;
    if (i.detalhe) { f('normal', 10); doc.splitTextToSize(limpo(i.detalhe), L).slice(0, 2).forEach(function (l) { t(l, x, yy); yy += 4.8; }); }
    yy += 1;
    [['Tipo:', (i.tipo === 'Não identificado' ? 'não identificado' : i.tipo) + (i.capacidade ? ' ' + i.capacidade : '')],
      ['Quantidade:', X.plural(i.quantidade, 'extintor', 'extintores')],
      ['Validade da recarga:', i.recarga ? X.mesAno(i.recarga) : 'data não encontrada'],
      ['Teste hidrostático:', i.teste ? 'até ' + i.teste : 'data não encontrada'],
      ['Condição:', i.condicao || 'não informada']].forEach(function (l) {
      f('bold', 10); t(l[0], x, yy); f('normal', 10); var ls = doc.splitTextToSize(limpo(l[1]), L - 38).slice(0, 2); ls.forEach(function (z, k) { t(z, x + 38, yy + k * 4.6); }); yy += 5.2 + (ls.length - 1) * 4.6;
    });
    if (i.obs && yy < y0 + 48) { f('normal', 9, [80, 84, 90]); t(cabe(i.obs, L), x, yy); }
    f('bold', 10, COR[s]); t(X.SIT[s].toUpperCase(), x, y0 + 55);
    f('normal', 8.5, [110, 114, 120]); t('Cadastrado em ' + X.dataBR(i.criado) + (i.por ? ' por ' + cabe(i.por, 40) : ''), D, y0 + 55, { align: 'right' });
  });

  var N = doc.getNumberOfPages();
  for (var p = 1; p <= N; p++) { doc.setPage(p); doc.setDrawColor(25, 26, 28); doc.line(E, 280, D, 280); f('normal', 9.5); doc.addImage(LOGO.completaPDF, 'PNG', E, 282.6, 32, 32 / LOGO.razaoCompleta, 'logo', 'FAST'); t('MNCS | Safe: controle de extintores', E + 37, 286); t('página ' + p + ' de ' + N, D, 286, { align: 'right' }); }
  return { doc: doc, blob: doc.output('blob'), nome: 'Extintores ' + info.nome.replace(/[^\wÀ-ÿ ]/g, '-') + '.pdf', base64: function () { return doc.output('datauristring').split('base64,')[1]; } };
};
