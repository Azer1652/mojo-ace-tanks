node ../sled-tmp/stage.cjs ../sled-tmp/s6 "390,844,dome,0,4,2|14;360,740,twins,1,8,16,1;740,360,snowmen,2,6,3|20;1100,620,dome,0,8,1|14,-1;320,568,tilt,0,3,3|15"
timeout 400 node tests/sled.e2e.cjs shared 740,360 ../sled-tmp/s6 2>&1 | cut -c1-900 | head -20
timeout 400 node tests/sled.e2e.cjs net 320,568 ../sled-tmp/s6 2>&1 | cut -c1-900 | head -20
