"""Read upstream TTFs in the supplied directory and create local OFL font subsets."""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[1]
upstream=Path(sys.argv[1])
files=[f for d in ['src','shared','server','client','tools'] for f in (root/d).iterdir()
       if f.suffix in ['.js','.mjs','.html','.css','.py'] and f.name!='game.js']
text=''.join(f.read_text(encoding='utf-8') for f in files)+''.join(chr(n) for n in range(32,127))
for name in ['EastSeaDokdo','GowunDodum']:
    font=TTFont(upstream/(name+'-Regular.ttf'))
    cutter=subset.Subsetter();cutter.populate(text=text);cutter.subset(font)
    font.flavor='woff2'
    font.save(root/'client/assets'/(name+'.woff2'))

