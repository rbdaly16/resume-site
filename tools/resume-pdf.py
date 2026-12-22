"""Build Bobby's one-page PDF résumé's HTML from profile.json (résumé bullets only, never site-only text or the phone).

Usage (from the repo root):
  python3 tools/resume-pdf.py profiles/bobby-daly/profile.json /tmp/resume.html 10.6
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
      --print-to-pdf=profiles/bobby-daly/media/Daly_Resume.pdf "file:///tmp/resume.html"
Lower the last number (font size in pt) if it spills onto a second page.
"""
import html
import json
import sys

profile_path, out_path = sys.argv[1], sys.argv[2]
font_pt = float(sys.argv[3]) if len(sys.argv) > 3 else 10.5
d = json.load(open(profile_path))
E = {e["org"]: e for e in d["entries"]}
esc = html.escape


def bold_numbers(text: str) -> str:
    return esc(text)


def years(e):
    s, end = e["start"][:4], (e.get("end") or "")[:4]
    if not end:
        return f"{s} - Present"
    if e.get("endLabel"):
        return f"{e['endLabel']} {end}"
    return end if e["kind"] == "education" and s != end and e is E.get("College of the Holy Cross") else f"{s} - {end}"


def entry(org, name, descriptor, title, title_note="", when=None, bullets=None):
    e = E[org]
    loc = e["location"]["label"]
    when = when or years(e)
    bl = bullets if bullets is not None else [b["text"] for b in e["bullets"]]
    desc = f" <i>{esc(descriptor)}</i>" if descriptor else ""
    note = f" <i>{esc(title_note)}</i>" if title_note else ""
    lis = "".join(f"<li>{bold_numbers(t)}</li>" for t in bl)
    return f"""<div class="entry">
  <div class="row"><span><b class="org">{esc(name)}</b>{desc}</span><b>{esc(loc)}</b></div>
  <div class="row"><span><b>{title}</b>{note}</span><b>{esc(when)}</b></div>
  <ul>{lis}</ul>
</div>"""


links = {l["label"]: l["url"] for l in d["links"]}
email = d.get("email", "")

yale = entry("Yale School of Management", "YALE SCHOOL OF MANAGEMENT", "", "Master of Business Administration (MBA)")
hc = entry("College of the Holy Cross", "COLLEGE OF THE HOLY CROSS", "", "Bachelor of Arts,</b> Physics<b>", when="2016")

proj_items = []
for p in d.get("projects", []):
    title = f"<a href=\"{esc(p['url'])}\">{esc(p['title'])}</a>" if p.get("url") else esc(p["title"])
    proj_items.append(f"<li><b>{title}:</b> {esc(p['description'])}</li>")
fl = E["Flatiron School"]
fl_links = {p["title"]: p["url"] for p in fl.get("voyage", {}).get("projects", [])}
proj_items.append(
    "<li><b>Machine learning (Flatiron School Data Science Bootcamp):</b> built a "
    f"<a href=\"{fl_links.get('Twitter NLP', '')}\">sentiment classifier for tweets</a> and a "
    f"<a href=\"{fl_links.get('Vision Zero Chicago', '')}\">Vision Zero Chicago crash analysis</a> in Python</li>"
)

ct = entry(
    "Office of Workforce Strategy, CT Government",
    "OFFICE OF WORKFORCE STRATEGY",
    "CT Government",
    "Executive Branch Analyst to Governor Lamont's Workforce Team",
    "(Full-Time, Now Part-Time)",
)
ent = entry("Entergy", "ENTERGY", "Electric Utility Company", "Data Analyst")
tfa = entry("Teach For America New Orleans", "TEACH FOR AMERICA", "Education Nonprofit", "Algebra II Teacher &amp; Content Lead")
ank = entry("Annkissam", "ANNKISSAM", "Medicaid Billing Software Development", "Project Manager")
pc = entry("Peace Corps Uganda", "PEACE CORPS", "Federal Volunteer Program", "Educator &amp; Grant Coordinator")

skills = {g["label"]: g["items"] for g in d["skills"]}
tech = ", ".join(skills.get("Technical Skills", []))
interests = ", ".join(skills.get("Further Interests", []))
langs = ", ".join(skills.get("Languages", []))
interests_line = interests.replace("Language Learning", f"Language Learning ({langs})") if langs else interests

html_out = f"""<!doctype html><html><head><meta charset="utf-8"><title>{esc(d['name'])} - Resume</title>
<style>
@page {{ size: letter; margin: 0.45in 0.6in 0.4in; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font-family: "Times New Roman", Times, serif; font-size: {font_pt}pt; line-height: 1.18; color: #000; }}
a {{ color: #1a4fb3; text-decoration: underline; }}
h1 {{ text-align: center; font-size: {font_pt + 3}pt; margin: 0; letter-spacing: 0.02em; }}
.contact {{ text-align: center; margin: 2pt 0 4pt; }}
h2 {{ font-size: {font_pt}pt; font-weight: normal; font-variant: small-caps; border-bottom: 1px solid #000; margin: 8pt 0 5pt; padding-bottom: 1pt; }}
.entry {{ margin: 0 0 5pt; }}
.row {{ display: flex; justify-content: space-between; gap: 12pt; }}
.org {{ text-transform: uppercase; }}
ul {{ margin: 1pt 0 0; padding-left: 14pt; }}
li {{ margin: 0.5pt 0; }}
ul.plain {{ margin-top: 0; }}
</style></head><body>
<h1>{esc(d['name']).upper()}</h1>
<div class="contact">Email: {esc(email)} | LinkedIn: <a href="{links.get('LinkedIn','')}">Robert Daly</a> | GitHub: <a href="{links.get('GitHub','')}">rbdaly16</a></div>
<h2>Education</h2>
{yale}
{hc}
<h2>{esc(d.get('projectsLabel', 'Projects'))}</h2>
<ul class="plain">{''.join(proj_items)}</ul>
<h2>Professional Experience</h2>
{ct}
{ent}
{tfa}
{ank}
{pc}
<h2>Additional Information</h2>
<ul class="plain">
<li><b>Technical Skills:</b> {esc(tech)}</li>
<li><b>Further Interests:</b> {esc(interests_line)}</li>
</ul>
</body></html>"""
open(out_path, "w").write(html_out)
print("ok")
