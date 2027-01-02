#!/usr/bin/env python3
"""Verify exact byte content of search packs in the signed APK before device testing."""
import hashlib
import pathlib
import zipfile

with zipfile.ZipFile('app/build/outputs/apk/debug/app-debug.apk') as apk:
    for name in ('hanoi-addresses', 'vietnam-addresses', 'vietnam-gazetteer'):
        asset = 'data/' + name + '.json.pack'
        expected = pathlib.Path('app/build/generated/artmapAssets') / asset
        actual = apk.read('assets/' + asset)
        assert actual.startswith(b'\x1f\x8b'), asset
        assert hashlib.sha256(actual).digest() == hashlib.sha256(expected.read_bytes()).digest(), asset
print('APK contains all three byte-exact gzip search packs')
