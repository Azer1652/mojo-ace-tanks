node ../sled-tmp/real2.cjs ../sled-tmp/s10
for a in "solo 740,360" "solo 320,568" "shared 740,360" "net 320,568"; do timeout 400 node tests/sled.e2e.cjs $a ../sled-tmp/s10 2>&1 | cut -c1-900 | head -20; done
