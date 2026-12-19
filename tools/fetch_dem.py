#!/usr/bin/env python3
"""Fetch the EU-DEM 25 m elevation grid for the model area from OpenTopoData.

Usage: python3 tools/fetch_dem.py dem.json
Grid: 40 m spacing, x east -760..1480 (the model reaches east to Greenhills), y north -880..880 metres from 54.1149 N, 9.1530 W.
The public API allows 100 points per request and about one request a second.
"""
import json, math, sys, time, urllib.request
LAT0,LON0=54.1149,-9.1530
kx=111320*math.cos(math.radians(LAT0));ky=110574
X0,X1,Y0,Y1,S=-760,1480,-880,880,40
xs=list(range(X0,X1+1,S));ys=list(range(Y0,Y1+1,S))
pts=[(x,y) for y in ys for x in xs]
out={}
for i in range(0,len(pts),100):
    chunk=pts[i:i+100]
    loc='|'.join('%.6f,%.6f'%(LAT0+y/ky,LON0+x/kx) for x,y in chunk)
    for attempt in range(4):
        try:
            r=json.load(urllib.request.urlopen('https://api.opentopodata.org/v1/eudem25m?locations='+loc,timeout=40))
            break
        except Exception as e:
            print('retry',e);time.sleep(3)
    for (x,y),res in zip(chunk,r['results']):out['%d,%d'%(x,y)]=res['elevation']
    time.sleep(1.2)
json.dump({'x0':X0,'y0':Y0,'s':S,'nx':len(xs),'ny':len(ys),'h':[out['%d,%d'%(x,y)] for y in ys for x in xs]},open(sys.argv[1] if len(sys.argv)>1 else 'dem.json','w'))
print(len(pts))
