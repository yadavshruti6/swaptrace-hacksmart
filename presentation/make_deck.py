#!/usr/bin/env python3
"""Build SwapTrace HackSmart 2.0 pitch deck (PPTX + PDF), 16:9, dark green theme."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from reportlab.lib.pagesizes import landscape
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

BASE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(BASE, "..", "docs", "screenshot-dashboard.png")
BG = RGBColor(0x06, 0x13, 0x0C); CARD = RGBColor(0x0D, 0x26, 0x18)
GREEN = RGBColor(0x00, 0xC8, 0x53); MINT = RGBColor(0x69, 0xF0, 0xAE)
WHITE = RGBColor(0xEA, 0xFF, 0xF2); MUTED = RGBColor(0x9F, 0xD3, 0xB4)
AMBER = RGBColor(0xFF, 0xB3, 0x00); RED = RGBColor(0xFF, 0x52, 0x52)

SLIDES = [
    ("title", "⚡ SwapTrace", "Who Has the Battery? — answered in seconds.",
     ["HackSmart 2.0 · Problem Statement 2", "Solo project by Shruti Yadav · B.Tech ECE, IIIT Kota ’27",
      "Every handover traced. Every missing battery found."]),
    ("bullets", "The problem", "Batteries move. Accountability doesn't.", [
        "A pack passes through drivers, swap stations and service hubs every day",
        "When it goes missing or arrives damaged, nobody can prove who had it last",
        "Ops loses batteries, drivers get blamed, disputes drag for days",
        "The core question is simple: who has the battery — and what's the proof?"]),
    ("bullets", "The solution", "A hash-linked chain of custody for every battery", [
        "Scan & hand over — both parties confirm; SoC + condition recorded",
        "Each event embeds the previous event's hash — history can't be quietly edited",
        "Anomaly engine flags overdue custody, SoC cliffs and repeat damage",
        "Missing/damaged cases open automatically with last custodian + evidence checklist"]),
    ("image", "Live dashboard", "Fleet KPIs, station network, status & handover charts", []),
    ("bullets", "Chain of custody", "Tamper-evident by design", [
        "Every handover: from → to, station, SoC, condition, note, timestamp",
        "hash = H(event ‖ previous hash) — edit one record and verification fails",
        "Custodian-gap detection catches handovers that skip a person",
        "One-click CSV audit export for ops, insurers and dispute resolution"]),
    ("bullets", "Anomaly engine", "Transparent rules, no black box", [
        "Overdue custody — driver holds a battery > 18 hours without a swap",
        "SoC cliff — charge drops > 45 points between handovers",
        "Repeat damage — 2+ damage reports routes the pack to service",
        "Broken chain — hash mismatch or custodian gap, flagged critical"]),
    ("bullets", "Case resolution", "From missing to recovered, in one queue", [
        "Case opens with last verified custodian, station and time",
        "Evidence checklist: verify chain → contact custodian → check swap log/CCTV",
        "Resolution writes the recovery back into the chain — loop closed",
        "Demo: BAT-1011 missing, BAT-1006 damaged — both resolvable live"]),
    ("bullets", "Tech & quality", "Built to ship, tested to trust", [
        "HTML5 + modern CSS + vanilla JS — zero-build, instant load, responsive, accessible",
        "Pure custody logic shared between UI and tests (framework-free)",
        "7 Node tests: chains, tamper detection, anomalies, cases — all passing",
        "localStorage persistence in demo; CSV audit; print-friendly reports"]),
    ("bullets", "Production roadmap", "From hackathon demo to fleet infrastructure", [
        "Node.js API + PostgreSQL append-only custody_events, SHA-256 + station signing keys",
        "QR/NFC battery tags, photo evidence on damaged handovers",
        "SMS/WhatsApp overdue alerts to the last custodian",
        "Role-based access: drivers, stations, ops — plus insurer audit views"]),
    ("title", "SwapTrace", "Every handover traced. Every missing battery found.",
     ["Shruti Yadav · IIIT Kota ’27 · github.com/yadavshruti6",
      "Thank you — questions welcome ⚡"]),
]

def add_bg(slide, prs):
    shape = slide.shapes.add_shape(1, 0, 0, prs.slide_width, prs.slide_height)
    shape.fill.solid(); shape.fill.fore_color.rgb = BG; shape.line.fill.background()
    bar = slide.shapes.add_shape(1, 0, prs.slide_height - Inches(0.12), prs.slide_width, Inches(0.12))
    bar.fill.solid(); bar.fill.fore_color.rgb = GREEN; bar.line.fill.background()

def textbox(slide, x, y, w, h, text, size, color, bold=False, align=PP_ALIGN.LEFT):
    tx = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tx.text_frame; tf.word_wrap = True
    p = tf.paragraphs[0]; p.text = text; p.font.size = Pt(size); p.font.bold = bold
    p.font.color.rgb = color; p.font.name = "Calibri"; p.alignment = align
    return tx

def build_pptx(path):
    prs = Presentation()
    prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    for kind, title, sub, bullets in SLIDES:
        s = prs.slides.add_slide(blank); add_bg(s, prs)
        if kind == "title":
            textbox(s, 0.9, 1.7, 11.5, 1.4, title, 60, WHITE, bold=True)
            textbox(s, 0.9, 3.1, 11.5, 0.9, sub, 28, MINT)
            for i, b in enumerate(bullets):
                textbox(s, 0.9, 4.3 + i * 0.55, 11.5, 0.5, b, 18, MUTED)
        elif kind == "image":
            textbox(s, 0.9, 0.55, 11.5, 0.8, title, 38, WHITE, bold=True)
            textbox(s, 0.9, 1.3, 11.5, 0.6, sub, 19, MINT)
            if os.path.exists(SHOT):
                s.shapes.add_picture(SHOT, Inches(1.4), Inches(2.05), width=Inches(10.5), height=Inches(4.9))
        else:
            textbox(s, 0.9, 0.65, 11.5, 0.85, title, 38, WHITE, bold=True)
            textbox(s, 0.9, 1.45, 11.5, 0.6, sub, 20, MINT)
            card = s.shapes.add_shape(1, Inches(0.9), Inches(2.35), Inches(11.5), Inches(4.35))
            card.fill.solid(); card.fill.fore_color.rgb = CARD; card.line.color.rgb = GREEN
            for i, b in enumerate(bullets):
                textbox(s, 1.35, 2.7 + i * 0.95, 10.7, 0.85, "⚡  " + b, 20, WHITE)
        textbox(s, 11.9, 6.95, 0.9, 0.35, "SwapTrace", 11, MUTED, align=PP_ALIGN.RIGHT)
    prs.save(path)

def build_pdf(path):
    W, H = landscape((960, 540))
    c = canvas.Canvas(path, pagesize=(W, H))
    for kind, title, sub, bullets in SLIDES:
        c.setFillColor(HexColor("#06130c")); c.rect(0, 0, W, H, fill=1, stroke=0)
        c.setFillColor(HexColor("#00c853")); c.rect(0, 0, W, 9, fill=1, stroke=0)
        if kind == "title":
            c.setFillColor(HexColor("#eafff2")); c.setFont("Helvetica-Bold", 46)
            c.drawString(65, H - 170, title.replace("⚡ ", ""))
            c.setFillColor(HexColor("#69f0ae")); c.setFont("Helvetica", 21)
            c.drawString(65, H - 215, sub)
            c.setFillColor(HexColor("#9fd3b4")); c.setFont("Helvetica", 14)
            for i, b in enumerate(bullets):
                c.drawString(65, H - 275 - i * 30, b)
        elif kind == "image":
            c.setFillColor(HexColor("#eafff2")); c.setFont("Helvetica-Bold", 30)
            c.drawString(65, H - 70, title)
            c.setFillColor(HexColor("#69f0ae")); c.setFont("Helvetica", 15)
            c.drawString(65, H - 98, sub)
            if os.path.exists(SHOT):
                c.drawImage(ImageReader(SHOT), 110, 35, width=W - 220, height=H - 165,
                            preserveAspectRatio=True, mask="auto")
        else:
            c.setFillColor(HexColor("#eafff2")); c.setFont("Helvetica-Bold", 30)
            c.drawString(65, H - 75, title)
            c.setFillColor(HexColor("#69f0ae")); c.setFont("Helvetica", 16)
            c.drawString(65, H - 105, sub)
            c.setFillColor(HexColor("#0d2618")); c.roundRect(65, 70, W - 130, H - 215, 14, fill=1, stroke=0)
            c.setFillColor(HexColor("#eafff2")); c.setFont("Helvetica", 15.5)
            for i, b in enumerate(bullets):
                # simple wrap at 92 chars
                words, lines, cur = b.split(), [], ""
                for w in words:
                    if len(cur) + len(w) + 1 > 92:
                        lines.append(cur); cur = w
                    else:
                        cur = (cur + " " + w).strip()
                if cur: lines.append(cur)
                y = H - 185 - i * 72
                for j, line in enumerate(lines[:2]):
                    c.drawString(95, y - j * 21, ("•  " if j == 0 else "    ") + line)
        c.setFillColor(HexColor("#9fd3b4")); c.setFont("Helvetica", 9)
        c.drawRightString(W - 40, 22, "SwapTrace · HackSmart 2.0")
        c.showPage()
    c.save()

if __name__ == "__main__":
    build_pptx(os.path.join(BASE, "SwapTrace_HackSmart2_Pitch.pptx"))
    build_pdf(os.path.join(BASE, "SwapTrace_HackSmart2_Pitch.pdf"))
    print("deck built:", os.listdir(BASE))
