"""Fit a character n-gram nearest-centroid intent classifier. No external packages."""
import json, re, math
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parents[1]/'src/campchamp'
def features(text):
    words=re.findall('[a-z0-9]+',text.lower())
    return {w[i:i+3] for word in words for w in [' '+word+' '] for i in range(len(w)-2)}
items=[]
df=Counter()
for line in (root/'topics.txt').read_text().splitlines():
    if not line or line.startswith('#'):continue
    title,questions,paths,answer=line.split('|')
    samples=[features(q) for q in questions.split(';')]
    for sample in samples:df.update(sample)
    items.append((title,paths.split(),answer,samples))
n=sum(len(i[3]) for i in items)
idf={k:round(math.log((1+n)/(1+df[k]))+1,4) for k in sorted(df)}
topics=[]
for title,paths,answer,samples in items:
    center=Counter()
    for row in samples:
        norm=math.sqrt(sum(idf[f]**2 for f in sorted(row)))
        for f in row:center[f]+=idf[f]/norm
    norm=math.sqrt(sum(center[f]**2 for f in sorted(center)))
    topics.append(dict(title=title,paths=paths,answer=answer,weights={f:round(center[f]/norm,5) for f in sorted(center)}))
(root/'model.json').write_text(json.dumps(dict(idf=idf,topics=topics),ensure_ascii=False,separators=(',',':'))+'\n')
print(n,'examples',len(topics),'topics')
