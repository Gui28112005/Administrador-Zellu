from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "relatorios" / "Relatorio_Comercial_Zellu.docx"
LOGO = ROOT / "assets" / "Logo.png"

GREEN = "10A37F"
GREEN_DARK = "08745F"
BLUE = "2563EB"
DARK = "10201D"
MUTED = "647672"
LIGHT = "F3FAF7"
LIGHT_BLUE = "EEF5FF"
BORDER = "DDE7E4"
AMBER_LIGHT = "FFF7E8"


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_border(cell, color=BORDER, size="8"):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right"):
        tag = "w:{}".format(edge)
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_cell_margins(cell, top=120, start=140, bottom=120, end=140):
    tc_pr = cell._tc.get_or_add_tcPr()
    margins = tc_pr.first_child_found_in("w:tcMar")
    if margins is None:
        margins = OxmlElement("w:tcMar")
        tc_pr.append(margins)
    values = {"top": top, "start": start, "bottom": bottom, "end": end}
    for key, value in values.items():
        tag = "w:{}".format(key)
        element = margins.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            margins.append(element)
        element.set(qn("w:w"), str(value))
        element.set(qn("w:type"), "dxa")


def set_table_width(table, width_pct=100):
    tbl_pr = table._tbl.tblPr
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(width_pct * 50))
    tbl_w.set(qn("w:type"), "pct")


def format_run(run, size=None, bold=None, color=None):
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def add_kicker(paragraph, text):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = paragraph.add_run(text.upper())
    format_run(run, size=8.5, bold=True, color=GREEN_DARK)
    paragraph.paragraph_format.space_after = Pt(3)


def add_heading(doc, text, level=1):
    paragraph = doc.add_paragraph()
    paragraph.style = "Heading {}".format(level)
    run = paragraph.add_run(text)
    format_run(run, color=DARK)
    return paragraph


def add_body(doc, text):
    paragraph = doc.add_paragraph()
    paragraph.style = "Body Text"
    paragraph.add_run(text)
    return paragraph


def add_bullet(doc, text, color=None):
    paragraph = doc.add_paragraph(style="List Bullet")
    run = paragraph.add_run(text)
    if color:
        format_run(run, color=color)
    return paragraph


def style_table(table, header_fill=GREEN_DARK):
    set_table_width(table)
    for row_index, row in enumerate(table.rows):
        for cell in row.cells:
            set_cell_border(cell)
            set_cell_margins(cell)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(0)
                paragraph.paragraph_format.line_spacing = 1.08
                for run in paragraph.runs:
                    run.font.size = Pt(9)
                    run.font.name = "Aptos"
        if row_index == 0:
            for cell in row.cells:
                set_cell_shading(cell, header_fill)
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        run.font.color.rgb = RGBColor.from_string("FFFFFF")
                        run.font.bold = True
        elif row_index % 2 == 0:
            for cell in row.cells:
                set_cell_shading(cell, "FAFCFB")


def add_metric_cards(doc):
    table = doc.add_table(rows=1, cols=3)
    table.autofit = False
    set_table_width(table)
    items = [
        ("Controle", "Centraliza usuários, planos, avisos, veículos e permissões em uma visão administrativa."),
        ("Operação", "Organiza frota, reservas e status de veículos para equipes e garagistas."),
        ("Crescimento", "Mostra métricas de novos usuários, premium, conversão e histórico de evolução."),
    ]
    for idx, (title, body) in enumerate(items):
        cell = table.cell(0, idx)
        set_cell_shading(cell, [LIGHT, LIGHT_BLUE, AMBER_LIGHT][idx])
        set_cell_border(cell, color="CFE4DC")
        set_cell_margins(cell, top=180, start=180, bottom=180, end=180)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(5)
        r = p.add_run(title)
        format_run(r, size=12, bold=True, color=[GREEN_DARK, BLUE, "9A5A08"][idx])
        p2 = cell.add_paragraph()
        p2.paragraph_format.space_after = Pt(0)
        p2.paragraph_format.line_spacing = 1.12
        r2 = p2.add_run(body)
        format_run(r2, size=8.8, color=DARK)
    doc.add_paragraph()


def add_footer(section):
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = footer.add_run("Zellu | Relatório comercial para empresas")
    format_run(run, size=8, color=MUTED)


def build():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(1.6)
    section.bottom_margin = Cm(1.5)
    section.left_margin = Cm(1.7)
    section.right_margin = Cm(1.7)
    add_footer(section)

    styles = doc.styles
    styles["Normal"].font.name = "Aptos"
    styles["Normal"].font.size = Pt(10)
    styles["Body Text"].font.name = "Aptos"
    styles["Body Text"].font.size = Pt(10)
    styles["Body Text"].paragraph_format.line_spacing = 1.12
    styles["Body Text"].paragraph_format.space_after = Pt(6)
    styles["Heading 1"].font.name = "Aptos Display"
    styles["Heading 1"].font.size = Pt(20)
    styles["Heading 1"].font.bold = True
    styles["Heading 1"].paragraph_format.space_before = Pt(10)
    styles["Heading 1"].paragraph_format.space_after = Pt(7)
    styles["Heading 2"].font.name = "Aptos"
    styles["Heading 2"].font.size = Pt(13)
    styles["Heading 2"].font.bold = True
    styles["Heading 2"].paragraph_format.space_before = Pt(8)
    styles["Heading 2"].paragraph_format.space_after = Pt(5)

    # Cover
    if LOGO.exists():
        p_logo = doc.add_paragraph()
        p_logo.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p_logo.add_run().add_picture(str(LOGO), width=Cm(3.0))

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(18)
    add_kicker(doc.add_paragraph(), "Proposta comercial")
    title = doc.add_paragraph()
    title.paragraph_format.space_after = Pt(8)
    r = title.add_run("Zellu para empresas")
    format_run(r, size=30, bold=True, color=DARK)
    subtitle = doc.add_paragraph()
    subtitle.paragraph_format.line_spacing = 1.08
    subtitle.paragraph_format.space_after = Pt(18)
    r = subtitle.add_run("Uma plataforma para organizar frota, viagens, usuários, planos e comunicação operacional com visão administrativa clara.")
    format_run(r, size=13, color=MUTED)

    add_metric_cards(doc)

    callout = doc.add_table(rows=1, cols=1)
    cell = callout.cell(0, 0)
    set_cell_shading(cell, GREEN)
    set_cell_border(cell, color=GREEN)
    set_cell_margins(cell, top=210, start=220, bottom=210, end=220)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Para empresas que querem parar de depender de planilhas, conversas soltas e controles manuais para saber quem usa, quais veículos existem e o que está acontecendo na operação.")
    format_run(r, size=11, bold=True, color="FFFFFF")

    meta = doc.add_paragraph()
    meta.paragraph_format.space_before = Pt(18)
    meta.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = meta.add_run("Documento de apresentação | Maio de 2026")
    format_run(r, size=9, color=MUTED)

    doc.add_section(WD_SECTION.NEW_PAGE)

    add_kicker(doc.add_paragraph(), "Resumo executivo")
    add_heading(doc, "Por que uma empresa contrataria o Zellu?", 1)
    add_body(
        doc,
        "Empresas que lidam com veículos, deslocamentos, equipes, clientes ou ativos precisam de previsibilidade. O Zellu se posiciona como uma central de organização: ajuda o administrador a acompanhar usuários, permissões, planos, veículos cadastrados, avisos, reservas e indicadores de crescimento em um único ambiente.",
    )
    add_body(
        doc,
        "A proposta é reduzir ruído operacional e dar mais visibilidade para a empresa tomar decisões: quem está usando, quais veículos estão registrados, quais recursos estão liberados e como a base evolui ao longo do tempo.",
    )

    add_heading(doc, "Principais motivos para contratar", 2)
    add_bullet(doc, "Centralizar informações de usuários, veículos, reservas e comunicação em uma plataforma própria.")
    add_bullet(doc, "Diminuir dependência de controles manuais, planilhas paralelas e mensagens espalhadas.")
    add_bullet(doc, "Liberar planos premium, ebooks e permissões com controle administrativo.")
    add_bullet(doc, "Acompanhar métricas de novos usuários, novos premium, conversão e engajamento.")
    add_bullet(doc, "Oferecer uma experiência mais profissional para empresas, garagistas e equipes com frota.")

    add_heading(doc, "Dores que o Zellu resolve", 1)
    pain_table = doc.add_table(rows=1, cols=3)
    hdr = pain_table.rows[0].cells
    hdr[0].text = "Dor comum"
    hdr[1].text = "Impacto para a empresa"
    hdr[2].text = "Como o Zellu ajuda"
    rows = [
        ("Cadastro espalhado", "Informação duplicada, difícil de conferir e atualizar.", "Base de usuários e veículos organizada no painel."),
        ("Falta de visão sobre planos", "Usuários podem ficar com acesso incorreto ou sem rastreio.", "Gestão de premium, plano ativo, ebooks e permissões."),
        ("Comunicação manual", "Avisos importantes se perdem em grupos e conversas.", "Broadcast administrativo para enviar avisos aos usuários."),
        ("Frota sem acompanhamento", "Dificuldade para saber quais veículos existem e seu status.", "Listagem de veículos, reservas, status e leitura rápida da operação."),
        ("Pouca métrica", "A empresa decide sem saber crescimento, conversão ou adoção.", "Painel com métricas de usuários novos, premium e gráficos."),
    ]
    for row in rows:
        cells = pain_table.add_row().cells
        for idx, value in enumerate(row):
            cells[idx].text = value
    style_table(pain_table)

    doc.add_section(WD_SECTION.NEW_PAGE)

    add_kicker(doc.add_paragraph(), "Solução")
    add_heading(doc, "O que a plataforma entrega", 1)
    solution_table = doc.add_table(rows=1, cols=2)
    hdr = solution_table.rows[0].cells
    hdr[0].text = "Módulo"
    hdr[1].text = "Valor para a empresa"
    modules = [
        ("Painel administrativo", "Acompanhar usuários, permissões, planos, avisos, premium, ebooks e veículos cadastrados."),
        ("Gestão de frota", "Visualizar veículos, status, saúde operacional, quilometragem e informações úteis para gestão."),
        ("Viagens e reservas", "Registrar solicitações, destino, período, passageiros e status da reserva."),
        ("Métricas e gráficos", "Entender crescimento da base, novos usuários, novos premium e taxa de conversão."),
        ("Controle de acesso", "Separar o ambiente administrativo do portal empresarial, evitando confusão entre quem opera e quem gerencia."),
    ]
    for module, value in modules:
        cells = solution_table.add_row().cells
        cells[0].text = module
        cells[1].text = value
    style_table(solution_table, header_fill=BLUE)

    add_heading(doc, "Benefícios percebidos", 1)
    benefits = doc.add_table(rows=2, cols=3)
    benefit_items = [
        ("Mais controle", "A empresa sabe quem usa e quais recursos estão liberados."),
        ("Menos retrabalho", "Dados ficam reunidos em vez de espalhados por planilhas e mensagens."),
        ("Decisão com dados", "Métricas ajudam a enxergar crescimento e conversão premium."),
        ("Experiência profissional", "Portal separado para empresas e painel próprio para admin."),
        ("Escalabilidade", "Estrutura preparada para mais usuários, veículos, planos e reservas."),
        ("Venda mais fácil", "A demonstração mostra valor claro para donos, gestores e garagistas."),
    ]
    for idx, item in enumerate(benefit_items):
        cell = benefits.cell(idx // 3, idx % 3)
        set_cell_shading(cell, [LIGHT, LIGHT_BLUE, AMBER_LIGHT][idx % 3])
        set_cell_border(cell, color="CFE4DC")
        set_cell_margins(cell, top=180, start=170, bottom=180, end=170)
        p = cell.paragraphs[0]
        r = p.add_run(item[0])
        format_run(r, size=11, bold=True, color=[GREEN_DARK, BLUE, "9A5A08"][idx % 3])
        p2 = cell.add_paragraph()
        r2 = p2.add_run(item[1])
        format_run(r2, size=8.8, color=DARK)

    doc.add_section(WD_SECTION.NEW_PAGE)

    add_kicker(doc.add_paragraph(), "Argumentos comerciais")
    add_heading(doc, "Como apresentar para empresas", 1)
    add_body(
        doc,
        "O discurso comercial deve ser simples: o Zellu ajuda a empresa a enxergar e controlar a operação. A venda não precisa começar por tecnologia; começa por economia de tempo, organização, profissionalismo e clareza.",
    )
    pitch_table = doc.add_table(rows=1, cols=2)
    hdr = pitch_table.rows[0].cells
    hdr[0].text = "Mensagem"
    hdr[1].text = "Como usar na venda"
    pitch_rows = [
        ("Controle sem complicar", "Mostrar que o painel reúne usuários, planos, veículos e avisos em poucos cliques."),
        ("Mais profissional para clientes e equipes", "Apresentar o portal separado como um ambiente mais confiável para operação."),
        ("Dados para crescer", "Usar os gráficos de novos usuários e premium para mostrar gestão com indicador real."),
        ("Flexível para diferentes negócios", "Falar com empresas com frota própria, garagens, equipes externas e serviços com deslocamento."),
    ]
    for row in pitch_rows:
        cells = pitch_table.add_row().cells
        cells[0].text = row[0]
        cells[1].text = row[1]
    style_table(pitch_table, header_fill=GREEN_DARK)

    add_heading(doc, "Indicadores que podem entrar na proposta", 2)
    add_bullet(doc, "Total de usuários cadastrados e usuários ativos.")
    add_bullet(doc, "Quantidade de usuários premium e taxa de conversão.")
    add_bullet(doc, "Novos usuários por período e novos premium por período.")
    add_bullet(doc, "Total de veículos cadastrados por conta.")
    add_bullet(doc, "Volume de reservas, viagens ou solicitações criadas.")
    add_bullet(doc, "Avisos enviados e campanhas internas realizadas.")

    add_heading(doc, "Modelo de implantação sugerido", 1)
    timeline = doc.add_table(rows=1, cols=4)
    hdr = timeline.rows[0].cells
    hdr[0].text = "Etapa"
    hdr[1].text = "Objetivo"
    hdr[2].text = "Duração"
    hdr[3].text = "Entrega"
    timeline_rows = [
        ("1. Diagnóstico", "Entender frota, usuários e rotina atual.", "1 a 2 dias", "Mapa inicial da operação."),
        ("2. Configuração", "Criar acessos, permissões e base inicial.", "2 a 5 dias", "Ambiente pronto para uso."),
        ("3. Treinamento", "Ensinar gestores e equipe a operar o painel.", "1 dia", "Equipe orientada."),
        ("4. Acompanhamento", "Monitorar uso, métricas e ajustes.", "30 dias", "Relatório de evolução."),
    ]
    for row in timeline_rows:
        cells = timeline.add_row().cells
        for idx, value in enumerate(row):
            cells[idx].text = value
    style_table(timeline, header_fill=BLUE)

    doc.add_section(WD_SECTION.NEW_PAGE)

    add_kicker(doc.add_paragraph(), "Fechamento")
    add_heading(doc, "Resumo para decisão", 1)
    add_body(
        doc,
        "Contratar o Zellu significa dar à empresa um painel de controle para uma rotina que normalmente fica fragmentada. A plataforma conversa com uma necessidade muito prática: organizar usuários, veículos, viagens, planos e comunicação com mais clareza.",
    )

    close_table = doc.add_table(rows=1, cols=2)
    close_table.autofit = False
    left = close_table.cell(0, 0)
    right = close_table.cell(0, 1)
    for cell, fill in [(left, LIGHT), (right, LIGHT_BLUE)]:
        set_cell_shading(cell, fill)
        set_cell_border(cell, color="CFE4DC")
        set_cell_margins(cell, top=200, start=200, bottom=200, end=200)
    left.paragraphs[0].add_run("Para o gestor").bold = True
    left.add_paragraph("Mais controle, menos retrabalho e visibilidade sobre a operação.")
    right.paragraphs[0].add_run("Para a empresa").bold = True
    right.add_paragraph("Uma plataforma própria, com dados, permissões, premium e frota em evolução.")

    add_heading(doc, "Chamada comercial", 2)
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run(
        "O Zellu é indicado para empresas que querem transformar controle operacional em vantagem competitiva: menos improviso, mais organização e uma base pronta para crescer."
    )
    format_run(r, size=12, bold=True, color=GREEN_DARK)

    next_steps = doc.add_table(rows=1, cols=1)
    cell = next_steps.cell(0, 0)
    set_cell_shading(cell, GREEN_DARK)
    set_cell_border(cell, color=GREEN_DARK)
    set_cell_margins(cell, top=220, start=240, bottom=220, end=240)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Próximo passo sugerido: apresentar uma demonstração guiada usando uma conta real ou ambiente de exemplo, mostrando métricas, cards de usuários, planos premium, veículos e reservas.")
    format_run(r, size=11, bold=True, color="FFFFFF")

    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    build()
