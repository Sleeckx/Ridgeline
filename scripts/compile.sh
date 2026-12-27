#!/bin/sh
set -eu
zig="${ZIG:-zig}"
"$zig" cc -O3 -ffast-math -fno-stack-protector -fno-builtin -nostdlib -target wasm32-freestanding -c engine/raster.c -o engine/raster.o
"$zig" wasm-ld --no-entry --export=begin --export=batch --export=tex --export=camera --export=__heap_base --export-memory --strip-all engine/raster.o -o dist/raster.wasm
