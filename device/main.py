import sys
import time

import machine


def main() -> None:
    print("ESP32 MicroPython ready!")
    print("Platform:", sys.platform)
    print("Version:", sys.version)
    print("CPU Freq (MHz):", machine.freq() // 1_000_000)
    time.sleep_ms(100)


if __name__ == "__main__":
    main()
