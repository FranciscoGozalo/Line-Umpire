"""Umpire as GitHub's Mac made it, unsigned (.github/workflows/testflight.yml), given its build number, signed for the App Store and packed, with no
Mac here: README, "Without one of Expo's builds".

  python3 tools/testflight.py <the unsigned app's folder> <build number> <keys, from testflight-keys.mjs> <the last build's ipa, opened> <out.ipa>

The last build, which Expo's own Mac made, is what it is held to: each part has the entitlements it had there, every part it had is there, and
what is signed is signed alike. RCODESIGN says where the signing tool is (cargo install apple-codesign). Nothing of the keys is printed."""
import hashlib, json, os, plistlib, re, shutil, struct, subprocess, sys, tempfile, zipfile

unsigned, number, keys, last, out = sys.argv[1:6]
tool = os.environ.get('RCODESIGN', 'rcodesign')
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# from the inside out, as each is sealed with what is in it
PARTS = ['Watch/UmpireWatch.app/PlugIns/UmpireFace.appex', 'Watch/UmpireWatch.app', 'PlugIns/UmpireLive.appex', '.']
app_json = json.load(open(os.path.join(root, 'app.json')))['expo']


def run(*args, **more):
    done = subprocess.run(args, capture_output=True, text=True, **more)
    if done.returncode:
        sys.exit(f'{os.path.basename(args[0])} {args[1] if len(args) > 1 else ""}: ' + re.sub(r'password\S*', 'password', done.stderr or done.stdout)[-1500:])
    return done.stdout


def plist(path):
    with open(path, 'rb') as f:
        return plistlib.load(f)


def write(path, what):
    with open(path, 'wb') as f:
        plistlib.dump(what, f, fmt=plistlib.FMT_BINARY)


def profile(path):
    """What a profile says, its own signature taken off."""
    done = subprocess.run(['openssl', 'smime', '-inform', 'der', '-verify', '-noverify', '-in', path], capture_output=True)
    return plistlib.loads(done.stdout)


def binary(folder):
    return os.path.join(folder, plist(os.path.join(folder, 'Info.plist'))['CFBundleExecutable'])


def signature(path):
    """What each kind of processor's code in a binary is signed with, read from the file itself: who it says it is, whose team, its flags, how
    its pages are hashed, which slots its seal has, and what it is allowed."""
    with open(path, 'rb') as f:
        data = f.read()
    (magic,), slices = struct.unpack('>I', data[:4]), []
    if magic == 0xcafebabe:
        (many,) = struct.unpack('>I', data[4:8])
        slices = [struct.unpack('>5I', data[8 + 20 * n:28 + 20 * n]) for n in range(many)]
    else:
        slices = [(*struct.unpack('<II', data[4:12]), 0, len(data), 0)]
    seen = {}
    for cpu, sub, start, size, _ in slices:
        code = data[start:start + size]
        wide = struct.unpack('<I', code[:4])[0] == 0xfeedfacf
        at, (commands,) = 32 if wide else 28, struct.unpack('<I', code[16:20])
        blob = b''
        for _ in range(commands):
            kind, long = struct.unpack('<II', code[at:at + 8])
            if kind == 0x1d:  # LC_CODE_SIGNATURE
                where, much = struct.unpack('<II', code[at + 8:at + 16])
                blob = code[where:where + much]
            at += long
        found = {}
        if blob:
            (count,) = struct.unpack('>I', blob[8:12])
            for n in range(count):
                slot, off = struct.unpack('>II', blob[12 + 8 * n:20 + 8 * n])
                (much,) = struct.unpack('>I', blob[off + 4:off + 8])
                found[slot] = blob[off:off + much]
        directory = found.get(0, b'')
        says = {'slots': sorted(found)}
        if directory:
            _, _, version, flags, _, name, special, _, _, hashed, kind, _, page = struct.unpack('>9I4B', directory[:40])
            text = lambda o: directory[o:directory.index(b'\0', o)].decode()
            says.update(version=hex(version), flags=hex(flags), name=text(name), special=special, hashes=(hashed, kind), page=page,
                        team=text(struct.unpack('>I', directory[48:52])[0]) if version >= 0x20200 else '')
            if version >= 0x20400:
                says['segment'] = hex(struct.unpack('>Q', directory[80:88])[0])
        says['allowed'] = plistlib.loads(found[5][8:]) if 5 in found else {}
        seen[(cpu, sub & 0xffffff)] = says
    return seen


def entitlements(folder):
    each = [s['allowed'] for s in signature(binary(folder)).values()]
    assert all(e == each[0] for e in each)
    return each[0]


work = tempfile.mkdtemp(prefix='umpire-')
try:
    shutil.copytree(os.path.join(unsigned, 'Payload'), os.path.join(work, 'Payload'), symlinks=True)
    if os.path.isdir(os.path.join(unsigned, 'Symbols')) and os.listdir(os.path.join(unsigned, 'Symbols')):
        shutil.copytree(os.path.join(unsigned, 'Symbols'), os.path.join(work, 'Symbols'))
    app, was = os.path.join(work, 'Payload', 'Umpire.app'), os.path.join(last, 'Payload', 'Umpire.app')

    # 1. its number, in every part, as Expo writes it
    for part in PARTS:
        path = os.path.join(app, part, 'Info.plist')
        info = plist(path)
        assert info['CFBundleShortVersionString'] == app_json['version'], (part, info['CFBundleShortVersionString'])
        assert info['CFBundleIdentifier'] == plist(os.path.join(was, part, 'Info.plist'))['CFBundleIdentifier'], part
        info['CFBundleVersion'] = number
        write(path, info)
    # 2. and the channel its updates come by
    path = os.path.join(app, 'Expo.plist')
    expo = plist(path)
    expo['EXUpdatesRequestHeaders'] = {'expo-channel-name': 'production'}
    write(path, expo)
    before = plist(os.path.join(was, 'Expo.plist'))
    assert {**expo, 'EXUpdatesRuntimeVersion': 0} == {**before, 'EXUpdatesRuntimeVersion': 0}, 'its updates are not set as they were'
    assert expo['EXUpdatesRuntimeVersion'] == app_json['version']

    # 3. each part of the last build is in this one: what isn't is said, to be looked at
    def names(folder):
        return {re.sub(r'[0-9a-f]{32}', '#', os.path.relpath(os.path.join(d, f), folder)) for d, _, files in os.walk(folder) for f in files}
    gone, new = names(was) - names(app), names(app) - names(was)
    gone = {n for n in gone if '_CodeSignature' not in n and 'embedded.mobileprovision' not in n}
    print('not in it any more:', sorted(gone)[:20] or 'nothing', '\nnew in it:', sorted(n for n in new if '_CodeSignature' not in n)[:20] or 'nothing')

    # 4. signed, from the inside out
    with open(os.path.join(keys, 'password')) as f:
        assert f.read() is not None
    sign = [tool, 'sign', '--p12-file', os.path.join(keys, 'dist.p12'), '--p12-password-file', os.path.join(keys, 'password'), '--timestamp-url', 'none', '--shallow']
    frameworks = sorted(os.path.join(d, x) for d, dirs, _ in os.walk(app) for x in dirs if x.endswith('.framework'))
    for one in frameworks:
        shutil.rmtree(os.path.join(one, '_CodeSignature'), ignore_errors=True)
        run(*sign, one)
        mine, theirs = signature(binary(one)), signature(binary(os.path.join(was, os.path.relpath(one, app))))
        if mine != theirs:
            print('  differs from the last build:', os.path.basename(one), {cpu: {k: (mine[cpu].get(k), theirs.get(cpu, {}).get(k)) for k in mine[cpu] if mine[cpu].get(k) != theirs.get(cpu, {}).get(k)} for cpu in mine})
    for part in PARTS:
        folder = os.path.normpath(os.path.join(app, part))
        name = plist(os.path.join(folder, 'Info.plist'))['CFBundleIdentifier']
        given = profile(os.path.join(keys, f'{name}.mobileprovision'))
        wants = entitlements(os.path.join(was, part))
        # nothing the profile doesn't allow, and none that Apple hasn't given leave for
        assert not set(wants) - set(given['Entitlements']), (part, set(wants) - set(given['Entitlements']))
        assert 'com.apple.developer.private-cloud-compute' not in wants
        shutil.copyfile(os.path.join(keys, f'{name}.mobileprovision'), os.path.join(folder, 'embedded.mobileprovision'))
        with tempfile.NamedTemporaryFile(dir=work, suffix='.plist', delete=False) as f:
            plistlib.dump(wants, f)
        shutil.rmtree(os.path.join(folder, '_CodeSignature'), ignore_errors=True)
        run(*sign, '--entitlements-xml-file', f.name, folder)
        os.remove(f.name)
        assert entitlements(folder) == wants, part
        # and signed as the last was, but for what differs between one build and the next
        mine, theirs = signature(binary(folder)), signature(binary(os.path.join(was, part)))
        if mine != theirs:
            for cpu in sorted(set(mine) | set(theirs)):
                a, b = mine.get(cpu, {}), theirs.get(cpu, {})
                print('  differs from the last build:', cpu, {k: (a.get(k), b.get(k)) for k in set(a) | set(b) if a.get(k) != b.get(k)})
        print('signed', part if part != '.' else 'Umpire.app', number)

    # 5. every file sealed as it is now, and none left out
    for folder in frameworks + [os.path.normpath(os.path.join(app, p)) for p in PARTS]:
        seal = plist(os.path.join(folder, '_CodeSignature', 'CodeResources'))['files2']
        for name, said in seal.items():
            want = said.get('hash2') if isinstance(said, dict) else None
            if want is None:
                continue
            with open(os.path.join(folder, name), 'rb') as f:
                assert hashlib.sha256(f.read()).digest() == want, (folder, name)
        print('sealed', os.path.relpath(folder, app), len(seal))

    # 6. packed as Xcode packs it
    if os.path.exists(out):
        os.remove(out)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for top in ('Payload', 'Symbols'):
            for d, dirs, files in os.walk(os.path.join(work, top)):
                dirs.sort()
                for f in sorted(files):
                    full = os.path.join(d, f)
                    assert not os.path.islink(full), full
                    z.write(full, os.path.relpath(full, work))
    print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
finally:
    shutil.rmtree(work, ignore_errors=True)
