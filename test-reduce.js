const size = 2000000;
const arr = new Uint8Array(size);
for(let i=0; i<size; i++) arr[i] = 65; // 'A'
console.time("reduce");
const str = arr.reduce((data, byte) => data + String.fromCharCode(byte), "");
console.timeEnd("reduce");
console.log(str.length);
