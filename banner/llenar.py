import re, shutil, zipfile, sys
from xml.sax.saxutils import escape as e

SRC, OUT = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(SRC)
s = z.read("ppt/slides/slide1.xml").decode()
rels = z.read("ppt/slides/_rels/slide1.xml.rels").decode()

FONT = '<a:latin typeface="Arial" panose="020B0604020202020204" pitchFamily="34" charset="0"/><a:ea typeface="Times New Roman"/><a:cs typeface="Arial" panose="020B0604020202020204" pitchFamily="34" charset="0"/>'
SZ = 800

def run(t, b=False, sz=None, sup=False, i=False):
    a = f' b="1"' if b else ''
    a += ' i="1"' if i else ''
    a += ' baseline="30000"' if sup else ''
    return f'<a:r><a:rPr lang="es-PE" sz="{sz or SZ}"{a} dirty="0">{FONT}</a:rPr><a:t>{e(t)}</a:t></a:r>'

def rich(t, sz=None):
    # **negrita** dentro del texto
    out = []
    for k, part in enumerate(re.split(r"\*\*", t)):
        if part:
            out.append(run(part, b=k % 2 == 1, sz=sz))
    return "".join(out)

LN = '<a:lnSpc><a:spcPct val="108000"/></a:lnSpc>'
def par(t, sz=None, after=200, algn="just", ln=None):
    return f'<a:p><a:pPr algn="{algn}">{ln or LN}<a:spcAft><a:spcPts val="{after}"/></a:spcAft></a:pPr>{rich(t, sz)}</a:p>'
def bul(t, sz=None, after=100):
    return (f'<a:p><a:pPr marL="171450" indent="-171450" algn="just">{LN}<a:spcAft><a:spcPts val="{after}"/></a:spcAft>'
            f'<a:buFontTx/><a:buChar char="-"/></a:pPr>{rich(t, sz)}</a:p>')
def sub(t, sz=None):
    return f'<a:p><a:pPr>{LN}<a:spcBef><a:spcPts val="300"/></a:spcBef><a:spcAft><a:spcPts val="100"/></a:spcAft></a:pPr>{run(t, b=True, sz=sz)}</a:p>'

def shape_with(text):
    for m in re.finditer(r"<p:sp>.*?</p:sp>", s, re.S):
        if text in "".join(re.findall(r"<a:t>([^<]*)</a:t>", m.group(0))):
            return m
    raise KeyError(text)

def fill_box(heading, body_xml):
    """Conserva el párrafo del título de la sección y reemplaza el resto."""
    global s
    m = shape_with(heading)
    b = m.group(0)
    paras = re.findall(r"<a:p>.*?</a:p>", b, re.S)
    first = paras[0]
    start = b.index(first) + len(first)
    end = b.index("</p:txBody>")
    nb = b[:start] + body_xml + b[end:]
    s = s[:m.start()] + nb + s[m.end():]

def replace_all_text(heading, new_paras_xml):
    global s
    m = shape_with(heading)
    b = m.group(0)
    a = b.index("<a:lstStyle/>") + len("<a:lstStyle/>")
    nb = b[:a] + new_paras_xml + b[b.index("</p:txBody>"):]
    s = s[:m.start()] + nb + s[m.end():]

# ---------- título ----------
m = shape_with("Esenciales")
b = m.group(0)
runs = re.findall(r"<a:r>.*?</a:r>", b, re.S)
r0 = runs[0]
newrun = re.sub(r"<a:t>[^<]*</a:t>", "<a:t>" + e("ReciApp: asignación distribuida de recojos de reciclaje con consenso Raft") + "</a:t>", r0)
for r in runs:
    b = b.replace(r, "", 1)
b = b.replace('<a:spcPts val="1000"/></a:spcAft></a:pPr>', '<a:spcPts val="1000"/></a:spcAft></a:pPr>' + newrun, 1)
s = s[:m.start()] + b + s[m.end():]

# ---------- autores ----------
A = 1000
autores = (f'<a:p>{run("Erick D. Ortega Moran*, Arturo M. Osorio Miranda, Sergio S. Ninasivincha Ore,", sz=A)}<a:br><a:rPr lang="es-PE" sz="1000"/></a:br>{run("Darcy Ortega Sullcaccori, ", sz=A)}{run("1,2", sz=A, sup=True)}{run("Yuri Núñez Medrano", sz=A)}</a:p>'
           f'<a:p>{run("1", sz=A, sup=True)}{run("Docente, Facultad de Ciencias", sz=A)}</a:p>'
           f'<a:p>{run("2", sz=A, sup=True)}{run("Curso: Programación Concurrente y Distribuida", sz=A)}</a:p>')
m = shape_with("Hinostroza")
b = m.group(0)
email_p = re.findall(r"<a:p>.*?</a:p>", b, re.S)[-1]
email_p = email_p.replace("pedrotorres@gmail.com", "erick.ortega.m@uni.pe")
a = b.index("<a:lstStyle/>") + len("<a:lstStyle/>")
b = b[:a] + autores + email_p + b[b.index("</p:txBody>"):]
s = s[:m.start()] + b + s[m.end():]
rels = re.sub(r'Target="mailto:[^"]*"', 'Target="mailto:erick.ortega.m@uni.pe"', rels)

# ---------- secciones ----------
fill_box("RESUMEN", par(
    "Si dos recicladores de ReciApp (Puente Piedra) toman el mismo pedido a la vez surge una condición de carrera. Con 200 recicladores y 50 pedidos, «leer y luego escribir» duplicó de 44 a 49 pedidos y una operación atómica, ninguno; replicando con Raft (3 nodos), el servicio volvió en 0,6–2,0 s al apagar al líder.", sz=720, after=0, ln='<a:lnSpc><a:spcPct val="100000"/></a:lnSpc>'))

fill_box("INTRODUCCIÓN",
    par("Muchos vecinos de Puente Piedra quieren reciclar, pero no saben cuándo pasa el reciclador. ReciApp, una app web con asistente de voz, publica cada pedido para que lo tome un reciclador cercano.", after=80)
    + bul("**Problema:** dos recicladores pueden tomar el mismo pedido a la vez, y si el único servidor cae, todo se detiene.")
    + bul("**Estado del arte:** los servicios de transporte coordinan sus asignaciones con datos replicados y consenso (Paxos, Raft).")
    + bul("**Objetivo:** que cada pedido tenga un solo dueño, con cientos de solicitudes simultáneas y aunque caiga un servidor.", after=0))

fill_box("MARCO TEÓRICO",
    bul("**Condición de carrera:** el resultado depende del orden en que varios hilos leen y escriben un dato compartido; «leer y luego escribir» deja una ventana para que otro hilo entre.")
    + bul("**Operación atómica:** UPDATE … WHERE estado = 'pendiente' cambia la fila solo si sigue libre, en un único paso indivisible.")
    + bul("**Raft** (Ongaro y Ousterhout, 2014): los nodos eligen un líder por votación; el líder replica un registro (log) de comandos y cada comando se confirma cuando lo guarda la mayoría. Con 2f + 1 nodos se toleran f caídas: con 3 nodos, una.", after=0))

fill_box("METODOLOGÍA",
    par("**Equipos:** laptop con Linux, Python 3 (threading, sockets TCP), SQLite (modo WAL) y red local.", after=60)
    + sub("Experimento 1: carrera de recicladores")
    + bul("200 hilos (recicladores) intentan tomar los mismos 50 pedidos en orden aleatorio; todos arrancan a la vez (barrera).")
    + bul("**Ingenua:** lee el estado, espera 2 ms (latencia de red) y escribe.")
    + bul("**Atómica:** un solo UPDATE condicionado, como en ReciApp.")
    + bul("Se cuentan tomas exitosas y pedidos con más de un dueño; 5 corridas por versión.")
    + sub("Experimento 2: clúster Raft")
    + bul("3 nodos con Raft implementado por el equipo en Python: un único hilo de consenso es dueño del log y los hilos de red le pasan trabajo por colas.")
    + bul("10 clientes concurrentes envían 1 000 comandos al líder y 1 000 a un seguidor, que los reenvía al líder.")
    + bul("Se apaga el líder (SIGKILL) 5 veces y se mide cuánto tarda el clúster en volver a confirmar comandos.", after=0))

fill_box("RESULTADOS Y DISCUSIONES", "")

fill_box("CONCLUSIONES",
    bul("**Se logró que cada pedido tenga un solo dueño:** con la actualización atómica hubo 0 duplicados en las 5 corridas (sin coordinación: 44–49).")
    + bul("**Se eliminó el punto único de falla:** con Raft (3 nodos), el servicio volvió en 0,6–2,0 s tras cada caída del líder.")
    + bul("**Se mantuvo un alto rendimiento:** el clúster confirmó unos 4 900 comandos/s con 1,8–3,0 ms de latencia.")
    + bul("Siguiente paso: conectar el «Tomar» de ReciApp al clúster y probar con 5 nodos.", after=0))

fill_box("BIBLIOGRAFÍA",
    par("[1] Ongaro, D. y Ousterhout, J. (2014). In Search of an Understandable Consensus Algorithm.", sz=650, after=0, algn="l", ln='<a:lnSpc><a:spcPct val="95000"/></a:lnSpc>')
    + par("[2] Lamport, L. (1978). Time, Clocks, and the Ordering of Events in a Distributed System.", sz=650, after=0, algn="l", ln='<a:lnSpc><a:spcPct val="95000"/></a:lnSpc>'))

fill_box("AGRADECIMIENTOS", par("Al profesor Yuri Núñez Medrano por su guía, y a los vecinos y recicladores de Puente Piedra que inspiraron ReciApp.", sz=800, after=0, algn="ctr"))

# ---------- tablas y texto dentro de RESULTADOS ----------
X0, Y0, W = 4212000, 3326390, 3276000
pad = 91440
def cell(t, b=False, fill=None, algn="ctr", sz=800):
    f = f'<a:solidFill><a:srgbClr val="{fill}"/></a:solidFill>' if fill else '<a:noFill/>'
    ln = ''.join(f'<a:{k}><a:ln w="6350"><a:solidFill><a:srgbClr val="7F7F7F"/></a:solidFill></a:ln></a:{k}>'.replace('<a:ln w', '<a:ln w').replace(f'<a:{k}><a:ln', f'<a:{k}').replace(f'</a:ln></a:{k}>', f'</a:{k}>') for k in [])
    borders = "".join(f'<a:{k} w="6350"><a:solidFill><a:srgbClr val="7F7F7F"/></a:solidFill></a:{k}>' for k in ("lnL", "lnR", "lnT", "lnB"))
    return (f'<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn="{algn}"/>{run(t, b=b, sz=sz)}</a:p></a:txBody>'
            f'<a:tcPr marL="45720" marR="45720" marT="27432" marB="27432" anchor="ctr">{borders}{f}</a:tcPr></a:tc>')
def table(idn, name, x, y, cols, rows, rh=165000):
    grid = "".join(f'<a:gridCol w="{c}"/>' for c in cols)
    trs = ""
    for i, r in enumerate(rows):
        trs += f'<a:tr h="{rh}">' + "".join(cell(t, b=(i == 0), fill=("1F4E79" if i == 0 else ("F2F2F2" if i % 2 == 0 else "FFFFFF")), algn=("l" if j == 0 else "ctr")) .replace(f'<a:rPr lang="es-PE" sz="900" b="1"', '<a:rPr lang="es-PE" sz="900" b="1"') for j, t in enumerate(r)) + "</a:tr>"
    # encabezado en blanco
    trs = trs.replace('sz="800" b="1" dirty="0">' + FONT + '</a:rPr>', 'sz="800" b="1" dirty="0"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>' + FONT + '</a:rPr>')
    return (f'<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="{idn}" name="{name}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>'
            f'<p:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{sum(cols)}" cy="{rh * len(rows)}"/></p:xfrm>'
            f'<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/>'
            f'<a:tblGrid>{grid}</a:tblGrid>{trs}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>')
def txbox(idn, name, x, y, w, h, paras):
    return (f'<p:sp><p:nvSpPr><p:cNvPr id="{idn}" name="{name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>'
            f'<p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>'
            f'<p:txBody><a:bodyPr wrap="square" lIns="91440" tIns="45720" rIns="91440" bIns="45720" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>{paras}</p:txBody></p:sp>')

iw = W - 2 * pad
x = X0 + pad
y = Y0 + 300000
extra = ""
cap1 = txbox(901, "Resultados texto 1", X0, y, W, 330000,
             par("**Tabla 1.** 200 recicladores por 50 pedidos (5 corridas).", sz=800, after=0, algn="l"))
y1 = y + 200000
t1 = table(902, "Tabla 1", x, y1, [int(iw * .34), int(iw * .33), iw - int(iw * .34) - int(iw * .33)],
           [["Versión", "Tomas exitosas", "Pedidos duplicados"], ["Ingenua", "226 – 249", "44 – 49"], ["Atómica", "50", "0"]])
y2 = y1 + 165000 * 3 + 150000
cap2 = txbox(903, "Resultados texto 2", X0, y2, W, 330000,
             par("**Tabla 2.** Clúster Raft de 3 nodos, 10 clientes.", sz=800, after=0, algn="l"))
y3 = y2 + 200000
t2 = table(904, "Tabla 2", x, y3, [int(iw * .62), iw - int(iw * .62)],
           [["Medición", "Valor"], ["Comandos/s vía líder", "4 977"], ["Comandos/s vía seguidor", "4 682"],
            ["Latencia p50 / p95", "1,8 / 3,0 ms"], ["Recuperación al apagar al líder", "0,6 – 2,0 s"]])
y4 = y3 + 165000 * 5 + 60000
disc = txbox(905, "Resultados discusión", X0, y4, W, Y0 + 3765600 - y4 - 30000,
             par("La actualización atómica asignó los 50 pedidos a un solo reciclador cada uno en las 5 corridas (0 duplicados). La versión sin coordinación, usada como referencia, duplicó hasta 49 de 50: el vecino recibiría a varios recicladores y los demás viajarían en vano.", sz=800, after=80)
             + par("El clúster atiende igual por el líder o por un seguidor (solo 6 % menos, porque este reenvía al líder). Al apagar al líder, los seguidores eligen otro cuando vence su temporizador de elección (base de 500 ms, con variación aleatoria); por eso la recuperación varió entre 0,6 y 2,0 s (mediana 1,3 s).", sz=800, after=0))
extra = ""
s = s.replace("</p:spTree>", extra + "</p:spTree>")

shutil.copy(SRC, OUT)
zin = zipfile.ZipFile(SRC)
zout = zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED)
for item in zin.infolist():
    data = zin.read(item.filename)
    if item.filename == "ppt/slides/slide1.xml":
        data = s.encode()
    elif item.filename == "ppt/slides/_rels/slide1.xml.rels":
        data = rels.encode()
    zout.writestr(item, data)
zout.close()
print("ok")
