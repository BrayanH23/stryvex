"""Build the compact on-device catalogue from the official CNF 2026 ZIP."""
import csv
import io
import json
import math
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

SOURCE = 'https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109'
with zipfile.ZipFile(sys.argv[1]) as archive:
    def rows(table):
        return csv.DictReader(io.TextIOWrapper(archive.open(table + '.csv'), encoding='utf-8-sig'))

    nutrient_codes = ('208', '203', '204', '205')  # kcal, protein, fat, total carbohydrate
    nutrients = defaultdict(dict)
    for row in rows('Nutrient_Amount'):
        code, value = row['Nutrient_Code'], row['Nutrient_Amount']
        if code in nutrient_codes and value.strip():
            v = float(value)
            if math.isfinite(v) and 0 <= v <= (952 if code == '208' else 101):
                nutrients[row['Food_Code']][code] = round(v, 2)
    weights = defaultdict(list)
    for row in rows('Measure_Weight_Conversion'):
        # CNF documents the returned value as edible grams per stated measure.
        # Refuse and preparation-yield factors are not edible household weights.
        if row['Measure_Type_Code'] == '6' and row['Measure_Weight_Conversion'].strip():
            grams = float(row['Measure_Weight_Conversion'])
            if math.isfinite(grams) and 0 < grams <= 3000:
                weights[row['Food_Code']].append([int(row['Measure_Code']), round(grams, 4)])
    labels = {
        int(row['Measure_Code']): [row['Measure_Description_and_Unit_EN'], row['Measure_Description_and_Unit_FR']]
        for row in rows('Measure_Name')
    }
    foods = []
    for row in rows('Food_Name'):
        code = row['Food_Code']
        if not all(k in nutrients[code] for k in nutrient_codes):
            continue
        foods.append([int(code), int(row['CNF_Food_Group_Code']), row['Food_Description_EN'].strip(),
                      row['Food_Description_FR'].strip(), [nutrients[code][k] for k in nutrient_codes],
                      [w for w in weights[code] if w[0] in labels]])

dest = Path(__file__).resolve().parents[1] / 'src' / 'cnfData.js'
used = {measure for *_, measures in foods for measure, _ in measures}
def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
with dest.open('w', encoding='utf-8') as f:
    f.write(f'// Source: Health Canada, Canadian Nutrient File 2026, under the Open Government Licence – Canada.\n// {SOURCE}\n// Adapted: only food names, edible measures and four macros; not a Health Canada product.\n')
    f.write('export const measures=' + encode({k:v for k,v in labels.items() if k in used}) + ';\nexport const foods=[\n')
    for row in foods:
        f.write(encode(row) + ',\n')
    f.write('];\n')
print(f'{len(foods)} foods, {len(used)} linked portion measures, {dest.stat().st_size} bytes')
