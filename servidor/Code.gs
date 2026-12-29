/**
 * Extintores – Igrejas Mananciais · servidor (Google Apps Script)
 * Fica ligado à planilha: Extensões > Apps Script. Rode "setup" uma vez e depois
 * Implantar > Nova implantação > App da Web (Executar como: Eu | Acesso: Qualquer pessoa).
 */
var TZ = 'America/Sao_Paulo';
var DIAS_AVISO = 60;
var ABA = { EXT: 'Extintores', IGR: 'Igrejas', CFG: 'Config' };
var CAB_EXT = ['ID', 'Igreja', 'Local', 'Detalhe do local', 'Tipo', 'Capacidade', 'Quantidade', 'Validade da recarga',
  'Teste hidrostático até', 'Situação', 'Condição', 'Observação', 'Foto do local', 'Foto da etiqueta',
  'Preenchido por', 'WhatsApp', 'Cadastrado em', 'Atualizado em', 'Registro'];
var CAB_IGR = ['Igreja', 'Ativa', 'Código de acesso', 'Andamento', 'Total de extintores', 'Vencidos', 'Vencem em 60 dias',
  'Sem data', 'Com problema', 'Água (AP)', 'CO2', 'Pó ABC', 'Pó BC', 'Outros', 'Responsável', 'WhatsApp', 'Concluído em', 'Último relatório', 'Pasta de fotos'];
var IGREJAS = ['Barra', 'Anchieta/Nilópolis', 'Angra', 'Bangu', 'Brasília', 'Campo Grande Park', 'Campo Grande West',
  'Duque de Caxias', 'Ilha do Governador', 'Méier', 'Niterói', 'Nova Iguaçu', 'Pedra de Guaratiba', 'Santa Cruz',
  'São João de Meriti', 'Sítio Mananciais', 'Taquara', 'Tijuca', 'Vargem Pequena', 'Vila da Penha', 'Vila Valqueire'];
var TIPOS = ['Água (AP)', 'CO2', 'Pó ABC', 'Pó BC', 'Outro', 'Não identificado'];

/* ---------- Planilha ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Extintores')
    .addItem('Atualizar situações e totais', 'atualizarTudo')
    .addItem('Preparar / reparar planilha', 'setup')
    .addToUi();
  atualizarTudo();
}

function setup() {
  var ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);
  var e = garantirAba_(ss, ABA.EXT, CAB_EXT), i = garantirAba_(ss, ABA.IGR, CAB_IGR), c = garantirAba_(ss, ABA.CFG, ['Configuração', 'Valor']);
  e.getRange('H2:H').setNumberFormat('mm/yyyy');
  e.getRange('Q2:R').setNumberFormat('dd/mm/yyyy hh:mm');
  ['A2:G', 'K2:L', 'O2:P'].forEach(function (f) { e.getRange(f).setNumberFormat('@'); });
  e.getRange('G2:G').setNumberFormat('0');
  i.getRange('C2:C').setNumberFormat('@');
  i.getRange('P2:P').setNumberFormat('@');
  i.getRange('Q2:Q').setNumberFormat('dd/mm/yyyy hh:mm');
  if (i.getLastRow() < 2) {
    i.getRange(2, 1, IGREJAS.length, 4).setValues(IGREJAS.map(function (n) { return [n, 'SIM', codigo_(), 'Não começou']; }));
  }
  if (c.getLastRow() < 2) {
    c.getRange('B2:B').setNumberFormat('@');
    c.getRange(2, 1, 1, 2).setValues([['Senha do administrador', Utilities.getUuid().replace(/-/g, '').slice(0, 8)]]);
  }
  coresSituacao_(e);
  pastaRaiz_();
  atualizarTudo();
  var vazia = ss.getSheets().filter(function (s) { return /^(Página1|Sheet1|Folha1)$/.test(s.getName()) && s.getLastRow() === 0; })[0];
  if (vazia) ss.deleteSheet(vazia);
}

function garantirAba_(ss, nome, cab) {
  var sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
  if (sh.getMaxColumns() < cab.length) sh.insertColumnsAfter(sh.getMaxColumns(), cab.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setBackground('#B5121B').setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  return sh;
}
function coresSituacao_(sh) {
  var r = sh.getRange('J2:J');
  sh.setConditionalFormatRules([['VENCIDO', '#F8D0D0'], ['VENCE EM BREVE', '#FFE7A8'], ['SEM DATA', '#E3E5E8'], ['EM DIA', '#CFEBD8']].map(function (x) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(x[0]).setBackground(x[1]).setRanges([r]).build();
  }));
}
function aba_(n) {
  var sh = SpreadsheetApp.getActive().getSheetByName(n);
  if (!sh) throw new Error('A planilha ainda não foi preparada (rode "setup")');
  return sh;
}
function codigo_() { return String(Math.floor(Math.random() * 1000)).padStart(3, '0'); }
function linhas_(nome, cols) {
  var sh = aba_(nome), n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, cols).getValues() : [];
}
/** Texto digitado nunca vira fórmula na planilha */
function txt_(s, max) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max || 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/* ---------- Pastas no Drive ---------- */
function pastaRaiz_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('PASTA');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  var nova = DriveApp.createFolder('Extintores - Fotos e relatórios das igrejas');
  p.setProperty('PASTA', nova.getId());
  return nova;
}
function pastaIgreja_(nome) {
  var raiz = pastaRaiz_(), n = nome.replace(/\//g, '-'), it = raiz.getFoldersByName(n);
  return it.hasNext() ? it.next() : raiz.createFolder(n);
}

/* ---------- Situação ---------- */
function situacao_(recarga, teste) {
  var hoje = new Date(), datas = [];
  if (recarga instanceof Date) datas.push(new Date(recarga.getFullYear(), recarga.getMonth() + 1, 0, 23, 59));
  if (Number(teste) > 2000) datas.push(new Date(Number(teste), 11, 31, 23, 59));
  var venc = datas.sort(function (a, b) { return a - b; })[0];
  if (venc && venc < hoje) return 'VENCIDO';
  if (!(recarga instanceof Date)) return 'SEM DATA';
  return venc - hoje <= DIAS_AVISO * 864e5 ? 'VENCE EM BREVE' : 'EM DIA';
}
function atualizarTudo() {
  var sh = aba_(ABA.EXT), ls = linhas_(ABA.EXT, CAB_EXT.length);
  if (ls.length) sh.getRange(2, 10, ls.length, 1).setValues(ls.map(function (r) { r[9] = situacao_(r[7], r[8]); return [r[9]]; }));
  var ig = linhas_(ABA.IGR, CAB_IGR.length);
  if (!ig.length) return;
  aba_(ABA.IGR).getRange(2, 5, ig.length, 10).setValues(ig.map(function (r) { return totais_(ls, r[0]); }));
}
function totais_(ls, igreja) {
  var t = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  ls.forEach(function (r) {
    if (r[1] !== igreja || r[18] === 'EXCLUÍDO') return;
    var q = Number(r[6]) || 1;
    t[0] += q;
    if (r[9] === 'VENCIDO') t[1] += q;
    if (r[9] === 'VENCE EM BREVE') t[2] += q;
    if (r[9] === 'SEM DATA') t[3] += q;
    if (r[10] && r[10] !== 'Tudo certo') t[4] += q;
    var k = TIPOS.indexOf(r[4]);
    t[5 + (k < 0 || k > 3 ? 4 : k)] += q;
  });
  return t;
}
function atualizarIgreja_(nome) {
  var ig = linhas_(ABA.IGR, 1), n = -1;
  ig.forEach(function (r, i) { if (r[0] === nome) n = i; });
  if (n < 0) return;
  aba_(ABA.IGR).getRange(n + 2, 5, 1, 10).setValues([totais_(linhas_(ABA.EXT, CAB_EXT.length), nome)]);
}

/* ---------- HTTP ---------- */
function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.action === 'igrejas') {
      return json_({ ok: true, igrejas: igrejas_().filter(function (i) { return i.ativa; }).map(function (i) { return i.nome; }) });
    }
    return json_({ ok: true, app: 'Extintores Mananciais' });
  } catch (err) { return json_({ ok: false, erro: String(err.message || err) }); }
}

function doPost(e) {
  var b, lock = null;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, erro: 'Pedido inválido' }); }
  function travar() { lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) { lock = null; throw new Error('OCUPADO'); } }
  try {
    var adm = String(b.action || '').indexOf('admin') === 0, ig = null;
    if (adm) checarAdmin_(b.senha); else ig = checarIgreja_(b.igreja, b.codigo);
    switch (b.action) {
      case 'dados': return json_({ ok: true, itens: itens_(ig.nome), info: publico_(ig) });
      case 'salvar': return json_(salvar_(ig, b, travar));
      case 'excluir': travar(); return json_(excluir_(ig, b.id));
      case 'concluir': travar(); return json_(concluir_(ig, b));
      case 'fotos': return json_(fotos_(b.ids, ig.nome));
      case 'relatorio': return json_(relatorio_(ig, b.pdf, travar));
      case 'adminPainel': travar(); atualizarTudo(); return json_({ ok: true, igrejas: igrejas_(), itens: itens_(null), planilha: SpreadsheetApp.getActive().getUrl(), pasta: pastaRaiz_().getUrl() });
      case 'adminFotos': return json_(fotos_(b.ids, null));
      case 'adminRelatorio': return json_(relatorio_(achar_(b.igreja), b.pdf, travar));
      case 'adminNovaIgreja': travar(); return json_(novaIgreja_(b.nome));
      case 'adminNovoCodigo': travar(); return json_(novoCodigo_(b.igreja, b.codigo));
      default: return json_({ ok: false, erro: 'Ação desconhecida' });
    }
  } catch (err) {
    var m = String(err.message || err);
    return json_({ ok: false, erro: m, tentar: /OCUPADO|too many|muitas vezes|Service|tempo limite|timed out|unavailable|try again/i.test(m) });
  } finally {
    if (lock) { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
  }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Acesso ---------- */
function tentativas_(chave, certo, msg) {
  var c = CacheService.getScriptCache(), k = 'erro_' + Utilities.base64EncodeWebSafe(chave, Utilities.Charset.UTF_8), n = Number(c.get(k)) || 0;
  // Código curto: bloqueia cedo e por mais tempo
  if (n >= 6) throw new Error('Muitas tentativas erradas. Espere 1 hora ou use o link enviado pela administração.');
  if (certo) return;
  c.put(k, String(n + 1), 3600);
  throw new Error(msg);
}
function checarAdmin_(s) {
  var v = linhas_(ABA.CFG, 2).filter(function (r) { return r[0] === 'Senha do administrador'; })[0];
  tentativas_('admin', !!v && String(v[1]) !== '' && String(v[1]).trim() === String(s || '').trim(), 'Senha incorreta');
}
function checarIgreja_(nome, codigo) {
  var i = achar_(nome);
  if (!i.ativa) throw new Error('Esta igreja está desativada no app');
  tentativas_(i.nome, i.codigo !== '' && i.codigo === String(codigo || '').trim(), 'Código de acesso incorreto');
  return i;
}
function igrejas_() {
  return linhas_(ABA.IGR, CAB_IGR.length).map(function (r, n) {
    return { linha: n + 2, nome: String(r[0]), ativa: String(r[1]).toUpperCase() === 'SIM', codigo: String(r[2]).trim(), andamento: r[3] || 'Não começou',
      total: Number(r[4]) || 0, responsavel: String(r[14] || ''), telefone: String(r[15] || ''), concluidoEm: iso_(r[16]), relatorio: String(r[17] || '') };
  }).filter(function (i) { return i.nome; });
}
function achar_(nome) {
  var i = igrejas_().filter(function (x) { return x.nome === nome; })[0];
  if (!i) throw new Error('Igreja não encontrada');
  return i;
}
function publico_(i) { return { nome: i.nome, andamento: i.andamento, responsavel: i.responsavel, telefone: i.telefone, concluidoEm: i.concluidoEm }; }
function iso_(d) { return d instanceof Date ? d.toISOString() : ''; }

/* ---------- Extintores ---------- */
function idFoto_(url) { var m = String(url || '').match(/[-\w]{25,}/); return m ? m[0] : ''; }
function item_(r) {
  r = r.map(function (v) { return typeof v === 'string' ? v.replace(/^'/, '') : v; });
  return { id: String(r[0]), igreja: r[1], local: String(r[2]), detalhe: String(r[3]), tipo: String(r[4]), capacidade: String(r[5]), quantidade: Number(r[6]) || 1,
    recarga: r[7] instanceof Date ? Utilities.formatDate(r[7], TZ, 'yyyy-MM') : '', teste: Number(r[8]) || '',
    condicao: String(r[10]), obs: String(r[11]), foto: idFoto_(r[12]), etiqueta: idFoto_(r[13]), por: String(r[14]), criado: iso_(r[16]), atualizado: iso_(r[17]) };
}
function itens_(igreja) {
  return linhas_(ABA.EXT, CAB_EXT.length).filter(function (r) { return r[0] && r[18] !== 'EXCLUÍDO' && (!igreja || r[1] === igreja); }).map(item_);
}
function linhaDoId_(id) {
  var ls = linhas_(ABA.EXT, 1);
  for (var i = 0; i < ls.length; i++) if (String(ls[i][0]) === id) return i + 2;
  return 0;
}
function gravarFoto_(ig, dados, nome) {
  var m = String(dados || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/);
  if (!m) throw new Error('Foto inválida');
  if (m[1].length > 6e6) throw new Error('Foto grande demais');
  return pastaIgreja_(ig.nome).createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', nome + '.jpg')).getUrl();
}
function salvar_(ig, b, travar) {
  var x = b.item || {}, id = String(x.id || '');
  if (!/^[\w-]{8,40}$/.test(id)) throw new Error('Cadastro sem identificação');
  if (!x.local) throw new Error('Informe onde o extintor fica');
  if (TIPOS.indexOf(x.tipo) < 0) throw new Error('Informe o tipo do extintor');
  var qtd = Math.floor(Number(x.quantidade));
  if (!(qtd >= 1 && qtd <= 200)) throw new Error('Quantidade inválida');
  var rec = String(x.recarga || '').match(/^(20\d\d)-(0[1-9]|1[0-2])$/), teste = Number(x.teste);
  var base = txt_(x.local, 40).replace(/[\/\\]/g, '-') + ' - ' + id.slice(0, 6);
  // As fotos sobem antes de entrar na fila da planilha: várias igrejas podem enviar juntas
  var f1 = b.foto ? gravarFoto_(ig, b.foto, base) : '', f2 = b.etiqueta ? gravarFoto_(ig, b.etiqueta, base + ' - etiqueta') : '';
  travar();
  var sh = aba_(ABA.EXT), lin = linhaDoId_(id), velho = lin ? sh.getRange(lin, 1, 1, CAB_EXT.length).getValues()[0] : null;
  if (velho && velho[1] !== ig.nome) throw new Error('Cadastro de outra igreja');
  if (!velho && !f1) throw new Error('Falta a foto do local');
  var data = rec ? new Date(Number(rec[1]), Number(rec[2]) - 1, 1, 12) : '';
  // Mantém a hora em que foi cadastrado no celular, mesmo que o envio aconteça depois
  var agora = new Date(), feito = new Date(x.criado);
  if (isNaN(feito) || feito > agora || agora - feito > 90 * 864e5) feito = agora;
  var ano = teste >= 2000 && teste <= 2100 ? teste : '';
  var r = [id, ig.nome, txt_(x.local, 60), txt_(x.detalhe, 120), x.tipo, txt_(x.capacidade, 20), qtd, data, ano, situacao_(data, ano),
    txt_(x.condicao, 200), txt_(x.obs, 300), f1 || velho[12], f2 || (velho ? velho[13] : ''), txt_(b.por, 60), txt_(b.telefone, 20),
    velho ? velho[16] : feito, agora, 'ATIVO'];
  sh.getRange(lin || sh.getLastRow() + 1, 1, 1, r.length).setValues([r]);
  mexeu_(ig, b);
  return { ok: true, item: item_(r) };
}
/** Qualquer mudança volta a igreja para "Em andamento" até alguém concluir de novo */
function mexeu_(ig, b) {
  var sh = aba_(ABA.IGR);
  sh.getRange(ig.linha, 4).setValue('Em andamento');
  if (b && b.por) sh.getRange(ig.linha, 15, 1, 2).setValues([[txt_(b.por, 60), txt_(b.telefone, 20)]]);
  sh.getRange(ig.linha, 19).setValue(pastaIgreja_(ig.nome).getUrl());
  atualizarIgreja_(ig.nome);
}
function excluir_(ig, id) {
  var lin = linhaDoId_(String(id)), sh = aba_(ABA.EXT);
  if (!lin) return { ok: true };
  if (sh.getRange(lin, 2).getValue() !== ig.nome) throw new Error('Cadastro de outra igreja');
  sh.getRange(lin, 18, 1, 2).setValues([[new Date(), 'EXCLUÍDO']]);
  mexeu_(ig);
  return { ok: true };
}
function concluir_(ig, b) {
  if (!itens_(ig.nome).length) throw new Error('Cadastre pelo menos um extintor antes de concluir');
  var sh = aba_(ABA.IGR), agora = new Date();
  sh.getRange(ig.linha, 4).setValue('Concluído');
  sh.getRange(ig.linha, 15, 1, 3).setValues([[txt_(b.por, 60), txt_(b.telefone, 20), agora]]);
  atualizarIgreja_(ig.nome);
  return { ok: true, info: publico_(achar_(ig.nome)) };
}
function fotos_(ids, igreja) {
  var pode = {};
  itens_(igreja).forEach(function (i) { pode[i.foto] = 1; pode[i.etiqueta] = 1; });
  var out = {};
  (ids || []).slice(0, 8).forEach(function (id) {
    if (!id || !pode[id]) return;
    try { out[id] = 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()); } catch (x) { out[id] = ''; }
  });
  return { ok: true, fotos: out };
}
function relatorio_(ig, pdf, travar) {
  var m = String(pdf || '').match(/^[A-Za-z0-9+\/=]+$/);
  if (!m || pdf.indexOf('JVBER') !== 0 || pdf.length > 4e7) throw new Error('Relatório inválido');
  var nome = 'Extintores ' + ig.nome.replace(/\//g, '-') + ' ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH-mm') + '.pdf';
  var url = pastaIgreja_(ig.nome).createFile(Utilities.newBlob(Utilities.base64Decode(pdf), 'application/pdf', nome)).getUrl();
  travar();
  aba_(ABA.IGR).getRange(ig.linha, 18).setValue(url);
  return { ok: true, url: url };
}

/* ---------- Administração ---------- */
function novaIgreja_(nome) {
  nome = txt_(nome, 60);
  if (nome.length < 2) throw new Error('Informe o nome da igreja');
  if (igrejas_().some(function (i) { return i.nome.toLowerCase() === nome.toLowerCase(); })) throw new Error('Essa igreja já existe');
  var sh = aba_(ABA.IGR);
  sh.getRange(sh.getLastRow() + 1, 1, 1, 4).setValues([[nome, 'SIM', codigo_(), 'Não começou']]);
  return { ok: true };
}
function novoCodigo_(nome, codigo) {
  if (codigo && !/^\d{3}$/.test(codigo)) throw new Error('O código precisa ter 3 números');
  var c = codigo || codigo_();
  aba_(ABA.IGR).getRange(achar_(nome).linha, 3).setValue(c);
  return { ok: true, codigo: c };
}
