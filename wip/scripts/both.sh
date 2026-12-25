node ../sled-tmp/stage.cjs ../sled-tmp/s4 "390,844,dome,0,8,12|17;844,390,ring,2,4,8|13;1100,620,twins,1,8,12,-1"
timeout 400 node tests/sled.e2e.cjs solo 360,740 ../sled-tmp/s4
