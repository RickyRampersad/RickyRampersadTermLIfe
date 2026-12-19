/* ═══════════════════════════════════════════════════════════════════════
   Event insurance — Guardian General's own request form, filled in
   Ricky Rampersad Branch · 10 December 2026

   Guardian General's "Public Liability Event / Short Term Coverage Request
   Form" is a flat PDF with no fields, so each answer is printed in the box
   beside its own question, measured off the form. It is built on the
   client's own device with pdf-lib (vendored in /motor-quote/vendor/) and
   travels with the request to the branch, which attaches it to the e-mail.

   An answer too long for its box is cut at the box with "continued on
   page 3", and the whole answer goes on an added page: nothing is lost and
   nothing runs off the form. The signature is left blank on purpose:
   "Completed online ... signed copy to follow" says so on the form itself.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* The form's answer column, in PDF points (612 x 1008). Each row is
     [page, top, bottom] read off the printed table. */
  var X0 = 252, X1 = 566.5, PAD = 5;
  function px(a) { return 1008 - a / 1.38889; }
  var ROWS = {
    name:   [0, 348, 418], addr:   [0, 418, 488], biz:    [0, 488, 558],
    type:   [0, 558, 628], agenda: [0, 628, 698], venue:  [0, 698, 768],
    period: [0, 768, 838], dates:  [0, 838, 908], times:  [0, 908, 978],
    limit:  [0, 978, 1048], guests: [0, 1048, 1118], sales:  [0, 1118, 1188],
    prior:  [0, 1188, 1270], priorIns: [0, 1270, 1351],
    gg:     [1, 20, 122], affil:  [1, 122, 192], similar: [1, 192, 291],
    simIns: [1, 291, 361], claims: [1, 361, 474], layout: [1, 474, 580],
    struct: [1, 580, 686], extra:  [1, 686, 792]
  };

  function clean(s) {   // WinAnsi only: anything else would make pdf-lib throw
    return String(s == null ? '' : s)
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-').replace(/…/g, '...')
      .replace(/[^\n -~ -ÿ]/g, '');
  }

  function dmy(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) return v || '';
    var mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return parseInt(m[3], 10) + ' ' + mo[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }

  function wrap(font, text, size, width) {
    var out = [];
    clean(text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = '';
      if (!words.length) { out.push(''); return; }
      words.forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (font.widthOfTextAtSize(t, size) <= width) { line = t; return; }
        if (line) out.push(line);
        while (font.widthOfTextAtSize(w, size) > width) {   // a word longer than the box
          var n = w.length;
          while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > width) n--;
          out.push(w.slice(0, n)); w = w.slice(n);
        }
        line = w;
      });
      out.push(line);
    });
    return out;
  }

  window.RRB_PDF = function (fields, cfg) {
    var PL = window.PDFLib;
    if (!PL) return Promise.reject(new Error('pdf-lib did not load'));
    var A = {};
    fields.forEach(function (f) { A[f.k] = f.value; });
    var yn = function (flag, detail, none) {
      if (!flag) return none || '';
      return flag === 'Yes' ? 'Yes' + (detail ? ' - ' + detail : '') : 'No';
    };

    var V = {
      name: A.ev_name, addr: A.ev_addr, biz: A.ev_biz, type: A.ev_type, agenda: A.ev_agenda,
      venue: A.ev_venue,
      period: dmy(A.ev_cov_from) + ' to ' + dmy(A.ev_cov_to),
      dates: dmy(A.ev_start) + ' to ' + dmy(A.ev_end),
      times: A.ev_times, limit: A.ev_limit, guests: A.ev_guests, sales: A.ev_sales || 'None',
      prior: A.ev_prior === 'Yes' ? 'Yes - ' + (A.ev_prior_d || '') : (A.ev_prior || ''),
      priorIns: A.ev_prior === 'Yes' ? yn(A.ev_prior_ins, A.ev_prior_ins_d) : 'Not applicable',
      gg: yn(A.ev_gg, A.ev_gg_d), affil: A.ev_affil || 'None given', similar: A.ev_similar || 'None given',
      simIns: yn(A.ev_sim_ins, A.ev_sim_ins_d, 'Not stated'), claims: A.ev_claims,
      layout: A.ev_layout, struct: A.ev_struct, extra: A.ev_extra || 'None'
    };

    return fetch(cfg.pdf.src).then(function (r) {
      if (!r.ok) throw new Error('form not found');
      return r.arrayBuffer();
    }).then(function (buf) {
      return PL.PDFDocument.load(buf).then(function (doc) {
        return doc.embedFont(PL.StandardFonts.HelveticaBold).then(function (bold) {
          return doc.embedFont(PL.StandardFonts.Helvetica).then(function (font) {
            var pages = doc.getPages(), more = [];
            var ink = PL.rgb(0.05, 0.12, 0.3);

            Object.keys(ROWS).forEach(function (k) {
              var text = V[k]; if (!text) return;
              var r = ROWS[k], page = pages[r[0]];
              var top = px(r[1]), bot = px(r[2]), w = X1 - X0 - 2 * PAD, h = top - bot - 2 * PAD;
              var size = 10, lines, lh;
              for (; size >= 6.5; size -= 0.5) {
                lines = wrap(font, text, size, w); lh = size * 1.18;
                if (lines.length * lh <= h) break;
              }
              var cut = lines.length * lh > h;
              if (cut) {
                var fit = Math.max(1, Math.floor(h / lh)) - 1;
                lines = lines.slice(0, fit);
                lines.push('(continued on page 3)');
                more.push([k, text]);
              }
              var y = top - PAD - size;
              lines.forEach(function (ln) {
                page.drawText(ln, { x: X0 + PAD, y: y, size: size, font: font, color: ink });
                y -= lh;
              });
            });

            /* The foot of page 2: who completed it and that it is not signed. */
            var who = clean((cfg.signer || '') + '');
            pages[1].drawText(clean('Completed online at rickyrampersadbranch.com' + (who ? ' by ' + who : '') +
              ' on ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) +
              '. Not yet signed: the signed copy follows from the branch.'),
              { x: 62, y: px(1010), size: 8, font: font, color: PL.rgb(0.35, 0.4, 0.45) });

            if (more.length) {
              var add = doc.addPage([612, 1008]), y2 = 960;
              add.drawText('Continued answers', { x: 62, y: y2, size: 14, font: bold, color: ink });
              y2 -= 26;
              more.forEach(function (m) {
                add.drawText(clean(m[0].toUpperCase()), { x: 62, y: y2, size: 8, font: bold, color: ink });
                y2 -= 13;
                wrap(font, m[1], 9.5, 488).forEach(function (ln) {
                  if (y2 < 50) { add = doc.addPage([612, 1008]); y2 = 960; }
                  add.drawText(ln, { x: 62, y: y2, size: 9.5, font: font, color: ink }); y2 -= 12.5;
                });
                y2 -= 10;
              });
            }
            return doc.save();
          });
        });
      });
    }).then(function (bytes) {
      var s = '', CH = 0x8000;
      for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
      return { name: cfg.pdf.name || 'Event-Coverage-Request-Form.pdf', type: 'application/pdf', data: btoa(s) };
    });
  };
})();
