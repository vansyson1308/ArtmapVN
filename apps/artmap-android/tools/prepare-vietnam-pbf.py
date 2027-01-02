#!/usr/bin/env python3
"""Conservative small-motorcycle access overrides for Vietnam only.
Original OSM data ODbL 1.0; derived data remains ODbL. Keep original PBF, source and this transformation.
"""
import sys, osmium
from collections import Counter
source,destination=sys.argv[1:3]
counts=Counter()
with osmium.SimpleWriter(destination,overwrite=True) as out:
    class Transform(osmium.SimpleHandler):
        def node(self,n): out.add_node(n)
        def relation(self,r): out.add_relation(r)
        def way(self,w):
            tags=dict(w.tags)
            forbidden=tags.get('highway') in ('motorway','motorway_link') or tags.get('motorroad')=='yes'
            restrictive=tags.get('motorcycle') in ('no','private','agricultural','forestry')
            if forbidden or restrictive:
                tags.update({'moped':'no','moped:forward':'no','moped:backward':'no','motorcycle':'no'})
                counts['motorway_or_motorroad' if forbidden else 'motorcycle_restricted']+=1
                out.add_way(w.replace(tags=tags))
            else: out.add_way(w)
    Transform().apply_file(source)
print(dict(counts))
