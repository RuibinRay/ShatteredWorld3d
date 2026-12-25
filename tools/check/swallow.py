# swallow.py <game folder> [folder of the version before]: a comment in the middle of a line that has swallowed the code after it, in every line that is new
# since the last commit (or since the folder named). node --check passes such a line, and so does every test that does not come through it: it has
# happened in more than ten rounds. load.sh runs this after every edit
import io, os, re, subprocess, sys
game = sys.argv[1]; before = sys.argv[2] if len(sys.argv) > 2 else None
code = re.compile(r'(;\s*$|\)\s*;|=>|\bif \(|\breturn\b.*;|\+\+|^\s*\}|\w\s=\s\S+\()')      # what the end of a statement looks like; plain words do not
def old(rel):
    if before:
        p = os.path.join(before, rel); return io.open(p, encoding='utf-8').read() if os.path.exists(p) else ''
    r = subprocess.run(['git', '-C', game, 'show', f'HEAD:./{rel}'], capture_output=True); return r.stdout.decode('utf-8', 'replace') if r.returncode == 0 else ''
found = 0
for sub in ('', 'tools', 'tools/check'):
    for f in sorted(os.listdir(os.path.join(game, sub))):
        if not f.endswith(('.js', '.mjs')): continue
        rel = f'{sub}/{f}' if sub else f; now = io.open(os.path.join(game, rel), encoding='utf-8').read().splitlines(); was = set(old(rel).splitlines())
        for i, line in enumerate(now, 1):
            if line in was: continue
            for m in re.finditer(r"(?<![:'\"`/\\])//(?!/)", line):
                if line[:m.start()].strip() and code.search(line[m.end():]): found += 1; print(f'SWALLOWED? {rel}:{i} // {line[m.end():].strip()[:140]}')
print(f'swallowed lines: {found}')
