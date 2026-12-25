for a in "solo 360,740" "solo 740,360" "shared 740,360" "net 320,568"; do timeout 400 node tests/sled.e2e.cjs $a ../sled-tmp/s5 2>&1 | cut -c1-1200; done
