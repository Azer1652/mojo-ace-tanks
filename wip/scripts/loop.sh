for i in 1 2 3 4 5 6 7 8; do timeout 200 node tests/zz.cjs solo 360,740 | grep -v "^on" | cut -c1-3000; done
