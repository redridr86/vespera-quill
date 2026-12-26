import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { FiveESheet, PdfSheetLayout } from '../types'
import { abilityModifier, formatModifier } from './dice'
import { SKILLS, saveModifier, skillModifier } from './sheets'

function signed(value: number): string {
  return formatModifier(value)
}

async function drawSheetPage(doc: PDFDocument, sheet: FiveESheet, title: string, pageIndex: number, pageCount: number) {
  const page = doc.addPage([612, 792])
  const font = await doc.embedFont(StandardFonts.TimesRoman)
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold)
  const form = doc.getForm()
  page.drawText(`${title}  (${pageIndex}/${pageCount})`, { x: 36, y: 760, size: 16, font: bold, color: rgb(0.2, 0.12, 0.05) })
  const fields: Array<[string, string, number, number]> = [
    ['name', sheet.name, 36, 730],
    ['classLevel', `${sheet.className} ${sheet.level}`, 220, 730],
    ['background', sheet.background, 400, 730],
    ['species', sheet.species, 36, 706],
    ['alignment', sheet.alignment, 220, 706],
    ['xp', String(sheet.level), 400, 706],
  ]
  for (const [name, value, x, y] of fields) {
    const field = form.createTextField(`${name}-p${pageIndex}`)
    field.setText(value)
    field.addToPage(page, { x, y, width: 160, height: 16 })
  }
  const abilities: Array<keyof typeof sheet.abilities> = ['str', 'dex', 'con', 'int', 'wis', 'cha']
  abilities.forEach((ability, index) => {
    const y = 660 - index * 28
    page.drawText(ability.toUpperCase(), { x: 36, y, size: 10, font: bold })
    const score = form.createTextField(`${ability}-p${pageIndex}`)
    score.setText(String(sheet.abilities[ability]))
    score.addToPage(page, { x: 80, y: y - 4, width: 36, height: 16 })
    page.drawText(signed(abilityModifier(sheet.abilities[ability])), { x: 122, y, size: 10, font })
    page.drawText(`Save ${signed(saveModifier(sheet, ability))}`, { x: 160, y, size: 9, font })
  })
  page.drawText(`AC ${sheet.ac}   HP ${sheet.hp}/${sheet.maxHp}   Temp ${sheet.tempHp}   Speed ${sheet.speed}   Prof ${signed(sheet.proficiency)}`, {
    x: 250, y: 660, size: 10, font,
  })
  SKILLS.forEach((skill, index) => {
    const y = 630 - index * 14
    const mark = sheet.skillProficiencies.includes(skill.id) ? '●' : '○'
    page.drawText(`${mark} ${skill.name} ${signed(skillModifier(sheet, skill.id))}`, { x: 250, y, size: 9, font })
  })
  const notes = form.createTextField(`notes-p${pageIndex}`)
  notes.setText(pageIndex === 1 ? sheet.features.join('\n') : pageIndex === 2 ? sheet.inventory.map((item) => `${item.name} x${item.qty}`).join('\n') : sheet.notes)
  notes.enableMultiline()
  notes.addToPage(page, { x: 36, y: 48, width: 540, height: 180 })
}

export async function exportFillableSheetPdf(sheet: FiveESheet, layout: PdfSheetLayout): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const pages = layout === '2014' ? 1 : layout === 'deloaf-2' ? 2 : 3
  const title = layout === '2014' ? 'Vespera Quill 2014-style character sheet' : `Vespera Quill deloaf ${pages}-page sheet`
  for (let i = 1; i <= pages; i += 1) await drawSheetPage(doc, sheet, title, i, pages)
  return doc.save()
}

export function downloadPdf(filename: string, bytes: Uint8Array): void {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
