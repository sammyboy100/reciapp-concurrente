import sys
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_LABEL_POSITION
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.dml.color import RGBColor
from pptx.util import Emu, Pt

AZUL = RGBColor(0x1F, 0x4E, 0x79)
NARANJA = RGBColor(0xED, 0x7D, 0x31)
GRIS = RGBColor(0x59, 0x59, 0x59)
CLARO = RGBColor(0xF2, 0xF2, 0xF2)
BLANCO = RGBColor(0xFF, 0xFF, 0xFF)

prs = Presentation(sys.argv[1])
sl = prs.slides[0]

def texto(x, y, w, h, partes, size=8, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, name="Texto"):
    tb = sl.shapes.add_textbox(Emu(x), Emu(y), Emu(w), Emu(h))
    tb.name = name
    tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
    for m in ("margin_left", "margin_right"): setattr(tf, m, Emu(91440))
    tf.margin_top = tf.margin_bottom = Emu(20000)
    first = True
    for par in partes:
        p = tf.paragraphs[0] if first else tf.add_paragraph(); first = False
        p.alignment = align
        for t, b, color in par:
            r = p.add_run(); r.text = t; r.font.size = Pt(size); r.font.bold = b; r.font.name = "Arial"
            if color: r.font.color.rgb = color
    return tb

def estilo_chart(ch, titulo):
    ch.has_title = False
    ch.font.size = Pt(7); ch.font.name = "Arial"
    va = ch.value_axis
    va.has_major_gridlines = True
    va.major_gridlines.format.line.color.rgb = RGBColor(0xD9, 0xD9, 0xD9)
    va.format.line.fill.background()
    va.tick_labels.font.size = Pt(7); va.tick_labels.font.color.rgb = GRIS
    ca = ch.category_axis
    ca.tick_labels.font.size = Pt(7); ca.tick_labels.font.color.rgb = GRIS
    ca.format.line.color.rgb = RGBColor(0xBF, 0xBF, 0xBF)

def nodo(x, y, d, txt, lider=False):
    c = sl.shapes.add_shape(MSO_SHAPE.OVAL, Emu(x), Emu(y), Emu(int(d * 2)), Emu(d))
    c.fill.solid(); c.fill.fore_color.rgb = AZUL if lider else BLANCO
    c.line.color.rgb = AZUL; c.line.width = Pt(1.25)
    tf = c.text_frame; tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
    r = p.add_run(); r.text = txt; r.font.size = Pt(6.5); r.font.bold = True; r.font.name = "Arial"
    r.font.color.rgb = BLANCO if lider else AZUL
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    return c

def flecha(x1, y1, x2, y2, color=AZUL):
    ln = sl.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Emu(x1), Emu(y1), Emu(x2), Emu(y2))
    ln.line.color.rgb = color; ln.line.width = Pt(1.25)
    ln.line._get_or_add_ln().append(ln.line._get_or_add_ln().makeelement(
        "{http://schemas.openxmlformats.org/drawingml/2006/main}tailEnd", {"type": "triangle", "w": "sm", "len": "sm"}))
    return ln

def caja(x, y, w, h, txt, fill, color=BLANCO, size=6.5):
    b = sl.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(x), Emu(y), Emu(w), Emu(h))
    b.fill.solid(); b.fill.fore_color.rgb = fill; b.line.fill.background()
    tf = b.text_frame; tf.margin_left = tf.margin_right = Emu(30000); tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
    r = p.add_run(); r.text = txt; r.font.size = Pt(size); r.font.bold = True; r.font.name = "Arial"; r.font.color.rgb = color
    return b

# ---------------- RESULTADOS ----------------
X0, Y0, W, H = 4212000, 3326390, 3276000, 3765600
ix, iw = X0 + 70000, W - 140000

# Figura 1: duplicados por corrida
cd = CategoryChartData()
cd.categories = ["Corrida 1", "Corrida 2", "Corrida 3", "Corrida 4", "Corrida 5"]
cd.add_series("Sin coordinación", (48, 44, 48, 49, 46))
cd.add_series("Atómica (ReciApp)", (0, 0, 0, 0, 0))
y = Y0 + 290000
texto(X0, y, W, 190000, [[("Fig. 1. ", True, None), ("Pedidos duplicados de 50, con 200 recicladores.", False, None)]], name="Fig 1 título")
gf = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Emu(ix), Emu(y + 180000), Emu(iw), Emu(860000), cd)
gf.name = "Figura 1"
ch = gf.chart
estilo_chart(ch, None)
ch.has_legend = True; ch.legend.position = XL_LEGEND_POSITION.BOTTOM; ch.legend.include_in_layout = False
ch.legend.font.size = Pt(7)
ch.value_axis.maximum_scale = 60; ch.value_axis.minimum_scale = 0; ch.value_axis.major_unit = 20
for s, col in zip(ch.series, (NARANJA, AZUL)):
    s.format.fill.solid(); s.format.fill.fore_color.rgb = col
pl = ch.plots[0]; pl.gap_width = 60; pl.overlap = -10
pl.has_data_labels = True; dl = pl.data_labels
dl.font.size = Pt(7); dl.font.bold = True; dl.number_format = "0"; dl.number_format_is_linked = False; dl.position = XL_LABEL_POSITION.OUTSIDE_END

# Tabla 1: Raft
y = Y0 + 1340000
texto(X0, y, W, 190000, [[("Tabla 1. ", True, None), ("Clúster Raft de 3 nodos, 10 clientes concurrentes.", False, None)]], name="Tabla 1 título")
filas = [("Medición", "Valor"), ("Comandos/s vía líder", "4 977"), ("Comandos/s vía seguidor", "4 682"), ("Latencia p50 / p95", "1,8 / 3,0 ms")]
rh = 160000
tb = sl.shapes.add_table(len(filas), 2, Emu(ix), Emu(y + 195000), Emu(iw), Emu(rh * len(filas)))
tb.name = "Tabla 1"
t = tb.table
t.columns[0].width = Emu(int(iw * .62)); t.columns[1].width = Emu(iw - int(iw * .62))
for i, fila in enumerate(filas):
    t.rows[i].height = Emu(rh)
    for j, v in enumerate(fila):
        c = t.cell(i, j); c.text = v
        c.margin_top = c.margin_bottom = Emu(15000); c.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = c.text_frame.paragraphs[0]; p.alignment = PP_ALIGN.LEFT if j == 0 else PP_ALIGN.CENTER
        r = p.runs[0]; r.font.size = Pt(7.5); r.font.name = "Arial"; r.font.bold = i == 0
        r.font.color.rgb = BLANCO if i == 0 else RGBColor(0x26, 0x26, 0x26)
        c.fill.solid(); c.fill.fore_color.rgb = AZUL if i == 0 else (CLARO if i % 2 == 0 else BLANCO)

# Figura 2: recuperación
cd2 = CategoryChartData()
cd2.categories = ["Prueba 1", "Prueba 2", "Prueba 3", "Prueba 4", "Prueba 5"]
cd2.add_series("Recuperación (s)", (0.61, 2.03, 1.28, 0.62, 1.83))
y = Y0 + 2240000
texto(X0, y, W, 190000, [[("Fig. 2. ", True, None), ("Segundos hasta volver a atender al apagar al líder.", False, None)]], name="Fig 2 título")
gf2 = sl.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Emu(ix), Emu(y + 180000), Emu(iw), Emu(700000), cd2)
gf2.name = "Figura 2"
ch2 = gf2.chart
estilo_chart(ch2, None)
ch2.has_legend = False
ch2.value_axis.maximum_scale = 2.5; ch2.value_axis.minimum_scale = 0; ch2.value_axis.major_unit = 1.0
ch2.value_axis.tick_labels.number_format = "0.0"; ch2.value_axis.tick_labels.number_format_is_linked = False
s2 = ch2.series[0]; s2.format.fill.solid(); s2.format.fill.fore_color.rgb = AZUL
pl2 = ch2.plots[0]; pl2.gap_width = 80
pl2.has_data_labels = True; d2 = pl2.data_labels
d2.font.size = Pt(7); d2.font.bold = True; d2.number_format = "0.0"; d2.number_format_is_linked = False; d2.position = XL_LABEL_POSITION.OUTSIDE_END

# Discusión
y = Y0 + 3110000
texto(X0, y, W, Y0 + H - y - 20000, [
    [("La versión atómica asignó cada pedido a un solo reciclador en todas las corridas (Fig. 1). El clúster atiende igual por el líder o por un seguidor (Tabla 1) y, al caer el líder, elige otro cuando vence el temporizador de elección (base 500 ms, aleatorio): por eso la recuperación varió entre 0,6 y 2,0 s (Fig. 2).", False, None)]],
    size=8, align=PP_ALIGN.JUSTIFY, name="Discusión")

# ---------------- MARCO TEÓRICO: esquema Raft ----------------
MX, MY, MW, MH = 645763, 4905776, 3276000, 1932598
d = 230000
yb = MY + MH - d - 110000
cxL = MX + 520000
L0 = MX + 120000
nodo(L0, yb - 10000, d, "Líder", lider=True)
nodo(L0 + 820000, yb - 150000, d, "Nodo 2")
nodo(L0 + 820000, yb + 130000, d, "Nodo 3")
flecha(L0 + 2 * d, yb + d // 2 - 40000, L0 + 820000, yb - 150000 + d // 2)
flecha(L0 + 2 * d, yb + d // 2 + 20000, L0 + 820000, yb + 130000 + d // 2)
texto(MX + 1450000, yb - 200000, MW - 1500000, 480000, [
    [("Replica el log", True, AZUL)],
    [("Se confirma con mayoría (2 de 3); si cae el líder, se vota otro.", False, None)]],
    size=7, anchor=MSO_ANCHOR.MIDDLE, name="Esquema Raft")

# ---------------- METODOLOGÍA: leer/escribir vs atómica ----------------
TX, TY, TW, TH = 645763, 6954744, 3276000, 3167574
rh = 150000
y1 = TY + TH - 2 * rh - 190000
lx = TX + 91440
texto(lx - 91440, y1 - 20000, 700000, rh + 40000, [[("Ingenua", True, NARANJA)]], size=7, anchor=MSO_ANCHOR.MIDDLE, name="Etiqueta ingenua")
caja(TX + 650000, y1, 520000, rh, "1. LEER", NARANJA)
flecha(TX + 1180000, y1 + rh // 2, TX + 1800000, y1 + rh // 2, NARANJA)
texto(TX + 1040000, y1 + rh - 10000, 900000, 130000, [[("hueco de 2 ms", False, NARANJA)]], size=6.5, align=PP_ALIGN.CENTER, name="Hueco")
caja(TX + 1810000, y1, 640000, rh, "2. ESCRIBIR", NARANJA)
texto(TX + 2460000, y1 - 30000, 800000, rh + 60000, [[("otro puede entrar", False, NARANJA)]], size=6.5, anchor=MSO_ANCHOR.MIDDLE, name="Riesgo")
y2 = y1 + rh + 150000
texto(lx - 91440, y2 - 20000, 700000, rh + 40000, [[("Atómica", True, AZUL)]], size=7, anchor=MSO_ANCHOR.MIDDLE, name="Etiqueta atómica")
caja(TX + 650000, y2, 1800000, rh, "UPDATE … WHERE estado = 'pendiente'", AZUL)
texto(TX + 2460000, y2 - 30000, 800000, rh + 60000, [[("un solo paso", False, AZUL)]], size=6.5, anchor=MSO_ANCHOR.MIDDLE, name="Un paso")

prs.save(sys.argv[2])
print("ok")
