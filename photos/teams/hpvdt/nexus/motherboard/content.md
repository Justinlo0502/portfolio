The motherboard acts as the brain of the whole system, the whole point of this project was to divise the workload and let each and one of those member to learn, hence there is one MCU in each board. 

When the system matures, the plan is to directly put the motherboard in contact with all the other sensors all reporting to one ESP32 running multiple threads in FreeRTOS. The capability of ESP32 will be able to handle the bandwidth of the data, even with wireless connection to the power monitor. 

[fill in more technical details]

# First idea
this was very early into my PCB designing career and as you can tell it looks very funy with the mickey mouse ears, we didnt' end up putting this through production because there were alot of physical violations

# Rev0 
This was the first batch of boards that I have sent to JLCPCB for production and I was really excited for it when it came... Just to find out I've swapped polarities on batteries, forgot differential routing on USB signals, wrong ports to the ESP... 

TLDR; this board ended up being a very expensive coaster. 

The failure of this board almost fortified my verification process as well as knowing what to check, how to check and when to check; all my later boards have seen much success 

# Rev1
This design incorporated even more features with a self charging batter pack with the Batter Mangement system (tested and validated in lab). Was very proud of that because this was crucial since we can only to afford to put this system in a very limited space, so everything has to be small. Small battery => short life. 

This charging system basically simplifies the number of boards we need during development. 

[Edit this, this sounds terrible]