#!/bin/sh
set -eu
zig="${ZIG:-zig}"
"$zig" cc -O3 -ffast-math -msimd128 -mnontrapping-fptoint -mbulk-memory -msign-ext -fno-stack-protector -fno-builtin -nostdlib -target wasm32-freestanding -c engine/raster.c -o engine/raster.o
"$zig" wasm-ld --no-entry --export=begin --export=sky --export=particles --export=antialias --export=clouds --export=environment --export=batch --export=instances --export=tileDepth --export=terrain --export=tex --export=trail --export=camera --export=__heap_base --export-memory --strip-all engine/raster.o -o dist/raster.wasm
